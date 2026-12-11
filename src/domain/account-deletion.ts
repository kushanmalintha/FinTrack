import { loanStatusFor } from './loans';

/**
 * Plans the deletion of everything a user owns (FR-005). Firestore has no cascading delete and
 * there are no Cloud Functions (D-001), so the app deletes document by document. The security
 * rules guard some deletes (refunds, repayments, loans with their principal, goal contributions),
 * so the order below is the one the rules allow. Pure: it only builds the list of writes.
 */

/** A path below `users/{uid}`, for example `['transactions', 'abc']`. The empty path is the profile. */
export type DocPath = readonly string[];

export type DeletionOp =
  | { kind: 'delete'; path: DocPath }
  /** `stamp` also sets `updatedAt` to the server time, as the normal edit flows do. */
  | { kind: 'update'; path: DocPath; data: Record<string, string | number>; stamp?: boolean };

/** One atomic write. Each step is committed on its own. */
export type DeletionStep = DeletionOp[];

export type DeletionTransaction = {
  id: string;
  type: string;
  amountMinor: number;
  refundOfId: string | null;
  refundedMinor: number;
  loanId: string | null;
};

export type DeletionSnapshot = {
  transactions: DeletionTransaction[];
  loans: { id: string; principalMinor: number; repaidMinor: number }[];
  goals: { id: string; contributionIds: string[] }[];
  accountIds: string[];
  categoryIds: string[];
  budgetIds: string[];
  recurringIds: string[];
};

/** A Firestore batch holds 500 writes; stay well under it. */
export const MAX_BATCH = 400;

const del = (...path: string[]): DeletionOp => ({ kind: 'delete', path });

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function deleteAll(collection: string, ids: readonly string[]): DeletionStep[] {
  return chunks(ids, MAX_BATCH).map((group) => group.map((id) => del(collection, id)));
}

export function principalIdOf(loanId: string): string {
  return `${loanId}_principal`;
}

export function planDeletion(snapshot: DeletionSnapshot): DeletionStep[] {
  const steps: DeletionStep[] = [];
  const handled = new Set<string>();
  const txById = new Map(snapshot.transactions.map((t) => [t.id, t]));
  const refunded = new Map(snapshot.transactions.map((t) => [t.id, t.refundedMinor]));
  const repaid = new Map(snapshot.loans.map((l) => [l.id, l.repaidMinor]));
  const loanById = new Map(snapshot.loans.map((l) => [l.id, l]));

  // 1. Refunds, one per write: each lowers its expense's `refundedMinor` by its own amount (I-6),
  //    and an expense with refunds cannot be deleted.
  for (const t of snapshot.transactions.filter((x) => x.type === 'refund')) {
    handled.add(t.id);
    const expense = t.refundOfId ? txById.get(t.refundOfId) : undefined;
    const step: DeletionStep = [del('transactions', t.id)];
    if (expense) {
      const next = Math.max(0, (refunded.get(expense.id) ?? 0) - t.amountMinor);
      refunded.set(expense.id, next);
      step.push({
        kind: 'update',
        path: ['transactions', expense.id],
        data: { refundedMinor: next },
        stamp: true,
      });
    }
    steps.push(step);
  }

  // 2. Repayments, one per write: each lowers its loan's `repaidMinor` (I-7). A loan with
  //    repayments cannot be deleted.
  for (const t of snapshot.transactions.filter((x) => x.type === 'loanRepayment')) {
    handled.add(t.id);
    const loan = t.loanId ? loanById.get(t.loanId) : undefined;
    const step: DeletionStep = [del('transactions', t.id)];
    if (loan) {
      const next = Math.max(0, (repaid.get(loan.id) ?? 0) - t.amountMinor);
      repaid.set(loan.id, next);
      step.push({
        kind: 'update',
        path: ['loans', loan.id],
        data: { repaidMinor: next, status: loanStatusFor(loan.principalMinor, next) },
      });
    }
    steps.push(step);
  }

  // 3. Each loan goes together with its principal transaction, in one write.
  for (const loan of snapshot.loans) {
    const principal = principalIdOf(loan.id);
    const step: DeletionStep = [del('loans', loan.id)];
    if (txById.has(principal)) {
      handled.add(principal);
      step.push(del('transactions', principal));
    }
    steps.push(step);
  }

  // 4. Goals: the goal first, then its contributions, which may be deleted freely once the goal
  //    is gone. The first write carries as many contributions as fit.
  for (const goal of snapshot.goals) {
    const [first = [], ...rest] = chunks(goal.contributionIds, MAX_BATCH - 1);
    steps.push([
      del('goals', goal.id),
      ...first.map((id) => del('goals', goal.id, 'contributions', id)),
    ]);
    for (const group of rest) {
      steps.push(group.map((id) => del('goals', goal.id, 'contributions', id)));
    }
  }

  // 5. Everything else: the remaining transactions (their refunds are already gone), then the
  //    collections nothing else refers to.
  const remaining = snapshot.transactions.filter((t) => !handled.has(t.id)).map((t) => t.id);
  steps.push(...deleteAll('transactions', remaining));
  steps.push(...deleteAll('accounts', snapshot.accountIds));
  steps.push(...deleteAll('categories', snapshot.categoryIds));
  steps.push(...deleteAll('budgets', snapshot.budgetIds));
  steps.push(...deleteAll('recurring', snapshot.recurringIds));

  // 6. The profile last, so a failure part-way leaves the user able to try again.
  steps.push([{ kind: 'delete', path: [] }]);
  return steps;
}
