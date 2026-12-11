import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';

import {
  planDeletion,
  type DeletionOp,
  type DeletionSnapshot,
  type DocPath,
} from '@/domain/account-deletion';

import { db } from './firebase';
import { write } from './write';

const userRef = (uid: string, path: DocPath): DocumentReference =>
  path.length === 0
    ? doc(db, 'users', uid)
    : doc(db, 'users', uid, path[0], ...(path.slice(1) as [string, ...string[]]));

async function idsOf(uid: string, name: string): Promise<string[]> {
  return (await getDocs(collection(db, 'users', uid, name))).docs.map((d) => d.id);
}

/** Reads what the user owns. The plan needs a few fields of transactions, loans and goals. */
async function readSnapshot(uid: string): Promise<DeletionSnapshot> {
  const [transactions, loans, goals, accountIds, categoryIds, budgetIds, recurringIds] =
    await Promise.all([
      getDocs(collection(db, 'users', uid, 'transactions')),
      getDocs(collection(db, 'users', uid, 'loans')),
      getDocs(collection(db, 'users', uid, 'goals')),
      idsOf(uid, 'accounts'),
      idsOf(uid, 'categories'),
      idsOf(uid, 'budgets'),
      idsOf(uid, 'recurring'),
    ]);
  return {
    transactions: transactions.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        type: String(data.type),
        amountMinor: Number(data.amountMinor) || 0,
        refundOfId: typeof data.refundOfId === 'string' ? data.refundOfId : null,
        refundedMinor: typeof data.refundedMinor === 'number' ? data.refundedMinor : 0,
        loanId: typeof data.loanId === 'string' ? data.loanId : null,
      };
    }),
    loans: loans.docs.map((d) => ({
      id: d.id,
      principalMinor: Number(d.data().principalMinor) || 0,
      repaidMinor: Number(d.data().repaidMinor) || 0,
    })),
    goals: await Promise.all(
      goals.docs.map(async (d) => ({
        id: d.id,
        contributionIds: (
          await getDocs(collection(db, 'users', uid, 'goals', d.id, 'contributions'))
        ).docs.map((c) => c.id),
      })),
    ),
    accountIds,
    categoryIds,
    budgetIds,
    recurringIds,
  };
}

function addOp(batch: ReturnType<typeof writeBatch>, uid: string, op: DeletionOp): void {
  const ref = userRef(uid, op.path);
  if (op.kind === 'delete') batch.delete(ref);
  else batch.update(ref, op.stamp ? { ...op.data, updatedAt: serverTimestamp() } : op.data);
}

/**
 * Deletes every document under `users/{uid}`, in the order the security rules allow, and the
 * profile last (FR-005). Safe to run again after a failure: it reads what is left each time.
 * `onProgress` receives the number of writes done and in total.
 */
export async function deleteAllUserData(
  uid: string,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const steps = planDeletion(await readSnapshot(uid));
  let done = 0;
  for (const step of steps) {
    const batch = writeBatch(db);
    for (const op of step) addOp(batch, uid, op);
    await write(() => batch.commit());
    done += 1;
    onProgress?.(done, steps.length);
  }
}
