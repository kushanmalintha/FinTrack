import { addMinor, subtractMinor } from './money';

/** Types M3 can create. The full list (FR-045) is extended in later milestones. */
export type TransactionType = 'income' | 'expense' | 'transfer';

export const TRANSACTION_TYPES: readonly { type: TransactionType; label: string }[] = [
  { type: 'expense', label: 'Expense' },
  { type: 'income', label: 'Income' },
  { type: 'transfer', label: 'Transfer' },
];

export function transactionTypeLabel(type: string): string {
  return TRANSACTION_TYPES.find((t) => t.type === type)?.label ?? type;
}

export type Transaction = {
  id: string;
  type: TransactionType;
  /** Always positive. The type gives the direction (D-010, FR-045). */
  amountMinor: number;
  /** The account the money leaves (expense, transfer) or enters (income). */
  accountId: string;
  /** Transfer destination. */
  toAccountId: string | null;
  categoryId: string | null;
  date: Date;
  note: string;
};

/** The parts of a transaction that decide balance effects. */
export type BalanceShape = Pick<Transaction, 'type' | 'amountMinor' | 'accountId' | 'toAccountId'>;

/** Net change per account id. Accounts with a zero change are omitted. */
export type BalanceDeltas = Record<string, number>;

function add(deltas: BalanceDeltas, accountId: string, amountMinor: number): void {
  const next = addMinor(deltas[accountId] ?? 0, amountMinor);
  if (next === 0) delete deltas[accountId];
  else deltas[accountId] = next;
}

/** How creating the transaction changes account balances (I-1, FR-045). */
export function balanceDeltas(tx: BalanceShape): BalanceDeltas {
  const deltas: BalanceDeltas = {};
  switch (tx.type) {
    case 'income':
      add(deltas, tx.accountId, tx.amountMinor);
      break;
    case 'expense':
      add(deltas, tx.accountId, -tx.amountMinor);
      break;
    case 'transfer':
      if (tx.toAccountId === null) throw new Error('A transfer needs a destination account');
      add(deltas, tx.accountId, -tx.amountMinor);
      add(deltas, tx.toAccountId, tx.amountMinor);
      break;
  }
  return deltas;
}

/** Deleting reverses the effect of creating. */
export function deleteDeltas(tx: BalanceShape): BalanceDeltas {
  const deltas: BalanceDeltas = {};
  for (const [id, amount] of Object.entries(balanceDeltas(tx))) deltas[id] = -amount;
  return deltas;
}

/**
 * The net change when `before` is replaced by `after`: reverse the old effect, apply the new one.
 * Handles a changed amount, a changed account, or both.
 */
export function editDeltas(before: BalanceShape, after: BalanceShape): BalanceDeltas {
  const deltas: BalanceDeltas = {};
  for (const [id, amount] of Object.entries(deleteDeltas(before))) add(deltas, id, amount);
  for (const [id, amount] of Object.entries(balanceDeltas(after))) add(deltas, id, amount);
  return deltas;
}

export type PeriodTotals = { incomeMinor: number; expenseMinor: number; netMinor: number };

/** Income, expenses and net for a set of transactions. Transfers are not counted (FR-043). */
export function periodTotals(
  transactions: readonly Pick<Transaction, 'type' | 'amountMinor'>[],
): PeriodTotals {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') incomeMinor = addMinor(incomeMinor, tx.amountMinor);
    else if (tx.type === 'expense') expenseMinor = addMinor(expenseMinor, tx.amountMinor);
  }
  return { incomeMinor, expenseMinor, netMinor: subtractMinor(incomeMinor, expenseMinor) };
}

export type TransactionFilter = {
  accountId?: string;
  categoryId?: string;
  type?: TransactionType;
};

/** Client-side filter, used for the combinations that have no index (see ARCHITECTURE). */
export function matchesFilter(tx: Transaction, filter: TransactionFilter): boolean {
  if (filter.type && tx.type !== filter.type) return false;
  if (filter.categoryId && tx.categoryId !== filter.categoryId) return false;
  if (filter.accountId && tx.accountId !== filter.accountId && tx.toAccountId !== filter.accountId)
    return false;
  return true;
}

export type DateGroup<T> = { key: string; date: Date; items: T[] };

/** Local calendar date key, `YYYY-MM-DD`. */
export function dateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Groups transactions already sorted newest first by local date (FR-042). */
export function groupByDate<T extends { date: Date }>(items: readonly T[]): DateGroup<T>[] {
  const groups: DateGroup<T>[] = [];
  for (const item of items) {
    const key = dateKey(item.date);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, date: item.date, items: [item] });
  }
  return groups;
}

/** The calendar day of `day` combined with the time of day of `time`. */
export function withDay(time: Date, day: Date): Date {
  const result = new Date(time);
  result.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return result;
}
