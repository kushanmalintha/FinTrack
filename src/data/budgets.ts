import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  where,
  Timestamp,
  type DocumentData,
} from 'firebase/firestore';

import { budgetId, type Budget, type LastAlert } from '@/domain/budgets';
import { periodTotals, spentByCategory, type Transaction } from '@/domain/transactions';

import { db } from './firebase';
import { toTransaction, type DateRange } from './transactions';
import { write } from './write';

const budgetsCollection = (uid: string) => collection(db, 'users', uid, 'budgets');
const budgetDoc = (uid: string, id: string) => doc(db, 'users', uid, 'budgets', id);

function toBudget(id: string, data: DocumentData): Budget {
  const last = data.lastAlert;
  return {
    id,
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : null,
    limitMinor: data.limitMinor,
    lastAlert:
      last && typeof last.periodKey === 'string' && typeof last.threshold === 'number'
        ? { periodKey: last.periodKey, threshold: last.threshold }
        : null,
  };
}

export function subscribeBudgets(
  uid: string,
  onBudgets: (budgets: Budget[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    budgetsCollection(uid),
    (snapshot) => onBudgets(snapshot.docs.map((d) => toBudget(d.id, d.data()))),
    onError,
  );
}

/**
 * Creates or edits a budget. The document id is the category id (or `overall`), so a category
 * can have only one budget. Changing the limit clears `lastAlert`, because the percentages
 * mean something different afterwards.
 */
export function saveBudget(
  uid: string,
  categoryId: string | null,
  limitMinor: number,
): Promise<void> {
  const ref = budgetDoc(uid, budgetId(categoryId));
  return write(() =>
    runTransaction(db, async (tx) => {
      const existing = await tx.get(ref);
      const sameLimit = existing.exists() && existing.data().limitMinor === limitMinor;
      const lastAlert = sameLimit ? (existing.data().lastAlert ?? null) : null;
      tx.set(ref, { categoryId, limitMinor, lastAlert });
    }),
  );
}

export function deleteBudget(uid: string, id: string): Promise<void> {
  return write(() => deleteDoc(budgetDoc(uid, id)));
}

/** True when a budget exists for the category. Part of the in-use check (I-5). */
export async function hasBudgetForCategory(uid: string, categoryId: string): Promise<boolean> {
  const snapshot = await getDocs(
    query(budgetsCollection(uid), where('categoryId', '==', categoryId)),
  );
  return !snapshot.empty;
}

/** Reads one budget, or null. */
export async function getBudgets(uid: string): Promise<Budget[]> {
  const snapshot = await getDocs(budgetsCollection(uid));
  return snapshot.docs.map((d) => toBudget(d.id, d.data()));
}

/**
 * Spent in one budget period: expenses minus refunds (I-3). For a category the existing
 * category + date index serves the query; the overall budget reads the period's transactions.
 */
export async function getPeriodSpent(
  uid: string,
  categoryId: string | null,
  range: DateRange,
): Promise<number> {
  // Newest first, exactly like the transaction list: the composite index is categoryId ASC,
  // date DESC (firestore.indexes.json). Without the orderBy Firestore asks for date ASC, which no
  // index serves, and the query fails.
  const constraints = [
    where('date', '>=', Timestamp.fromDate(range.start)),
    where('date', '<', Timestamp.fromDate(range.endExclusive)),
    orderBy('date', 'desc'),
  ];
  const transactions = collection(db, 'users', uid, 'transactions');
  const snapshot = await getDocs(
    query(
      transactions,
      ...(categoryId ? [where('categoryId', '==', categoryId)] : []),
      ...constraints,
    ),
  );
  const list: Transaction[] = snapshot.docs.map((d) => toTransaction(d.id, d.data()));
  return categoryId ? (spentByCategory(list)[categoryId] ?? 0) : periodTotals(list).expenseMinor;
}

/**
 * Records that an alert was shown. Re-reads the budget so that two quick saves cannot both
 * alert: it writes only if the threshold is still higher than what is stored for this period.
 * Resolves to true when it recorded the alert, which means the caller should show it.
 */
export function recordAlert(
  uid: string,
  id: string,
  periodKey: string,
  threshold: number,
): Promise<boolean> {
  const ref = budgetDoc(uid, id);
  return write(() =>
    runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) return false;
      const last: LastAlert | null = toBudget(snapshot.id, snapshot.data()).lastAlert;
      const alerted = last && last.periodKey === periodKey ? last.threshold : 0;
      if (threshold <= alerted) return false;
      tx.update(ref, { lastAlert: { periodKey, threshold } });
      return true;
    }),
  );
}
