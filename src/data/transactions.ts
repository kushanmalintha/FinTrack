import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  type DocumentData,
  type FieldValue,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Transaction as FirestoreTransaction,
} from 'firebase/firestore';

import { adjustmentFor } from '@/domain/adjustment';
import type {
  AdjustmentEditData,
  RefundFormData,
  TransactionFormData,
} from '@/domain/transaction-form';
import {
  balanceDeltas,
  canDeleteExpense,
  deleteDeltas,
  editDeltas,
  matchesFilter,
  refundCapacity,
  TransactionRuleError,
  type AdjustmentDirection,
  type BalanceDeltas,
  type Transaction,
  type TransactionFilter,
  type TransactionType,
} from '@/domain/transactions';

import { db } from './firebase';
import { write } from './write';

/** Page size for the transaction list (NFR-004). */
export const PAGE_SIZE = 50;

export type TransactionFields = TransactionFormData;

export const transactionsCollection = (uid: string) => collection(db, 'users', uid, 'transactions');
export const transactionDoc = (uid: string, id: string) =>
  doc(db, 'users', uid, 'transactions', id);
const REFUND_CAP_MESSAGE = 'Refunds cannot add up to more than the expense.';
const REFUNDED_DELETE_MESSAGE =
  'This expense has refunds. Delete its refunds first, then delete the expense.';
const REFUNDED_CATEGORY_MESSAGE = 'The category cannot change while the expense has refunds.';
const LOAN_TRANSACTION_MESSAGE =
  'Loans and repayments are changed from the loan screen, not from the transaction list.';
const REFUNDED_AMOUNT_MESSAGE = 'The amount cannot be lower than the refunds already recorded.';

export const accountDoc = (uid: string, id: string) => doc(db, 'users', uid, 'accounts', id);

export function toTransaction(id: string, data: DocumentData): Transaction {
  const date = data.date;
  return {
    id,
    type: data.type as TransactionType,
    amountMinor: data.amountMinor,
    accountId: data.accountId,
    toAccountId: typeof data.toAccountId === 'string' ? data.toAccountId : null,
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : null,
    date: date && typeof date.toDate === 'function' ? date.toDate() : new Date(0),
    note: typeof data.note === 'string' ? data.note : '',
    direction:
      data.direction === 'increase' || data.direction === 'decrease'
        ? (data.direction as AdjustmentDirection)
        : null,
    refundOfId: typeof data.refundOfId === 'string' ? data.refundOfId : null,
    refundedMinor: typeof data.refundedMinor === 'number' ? data.refundedMinor : 0,
    loanId: typeof data.loanId === 'string' ? data.loanId : null,
  };
}

/** The fields that depend on the type. Rules (D-023) reject extras, so only the right ones. */
function typeFields(fields: TransactionFields): Record<string, unknown> {
  if (fields.type === 'transfer') return { toAccountId: fields.toAccountId };
  return { categoryId: fields.categoryId };
}

export function applyDeltas(
  uid: string,
  deltas: BalanceDeltas,
  update: (ref: ReturnType<typeof accountDoc>, data: { balanceMinor: FieldValue }) => void,
): void {
  for (const [accountId, delta] of Object.entries(deltas)) {
    update(accountDoc(uid, accountId), { balanceMinor: increment(delta) });
  }
}

export async function assertAccountsExist(
  tx: FirestoreTransaction,
  uid: string,
  accountIds: readonly string[],
): Promise<void> {
  for (const accountId of accountIds) {
    if (!(await tx.get(accountDoc(uid, accountId))).exists()) {
      throw new TransactionRuleError('An account used by this transaction no longer exists.');
    }
  }
}

/**
 * Creates a transaction and changes the account balances in one atomic write (I-1). The
 * transaction runs in a Firestore transaction rather than a batch so that every write is
 * all-or-nothing and a missing account fails the whole write.
 */
export function createTransaction(uid: string, fields: TransactionFields): Promise<string> {
  const ref = doc(transactionsCollection(uid));
  const deltas = balanceDeltas(fields);
  return write(() =>
    runTransaction(db, async (tx) => {
      // All reads first: confirm every affected account exists.
      for (const accountId of Object.keys(deltas)) {
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) {
          throw new Error('An account used by this transaction no longer exists.');
        }
      }
      tx.set(ref, {
        type: fields.type,
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        ...typeFields(fields),
        ...(fields.type === 'expense' ? { refundedMinor: 0 } : {}),
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }).then(() => ref.id),
  );
}

async function readExisting(
  tx: FirestoreTransaction,
  uid: string,
  id: string,
): Promise<Transaction> {
  const snapshot = await tx.get(transactionDoc(uid, id));
  if (!snapshot.exists()) throw new Error('This transaction no longer exists.');
  return toTransaction(snapshot.id, snapshot.data());
}

/**
 * Edits a transaction and moves each affected balance by the net difference, in one atomic
 * transaction (I-1). The type cannot change (rules); delete and re-add instead.
 */
export function updateTransaction(
  uid: string,
  id: string,
  fields: TransactionFields,
): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readExisting(tx, uid, id);
      if (before.type === 'loan' || before.type === 'loanRepayment') {
        throw new TransactionRuleError(LOAN_TRANSACTION_MESSAGE);
      }
      if (before.type !== fields.type) throw new Error('The type of a transaction cannot change.');
      if (before.type === 'expense' && (before.refundedMinor ?? 0) > 0) {
        // Refunds copy the expense's category and are capped by its amount (I-6).
        if (fields.categoryId !== before.categoryId)
          throw new TransactionRuleError(REFUNDED_CATEGORY_MESSAGE);
        if (fields.amountMinor < (before.refundedMinor ?? 0)) {
          throw new TransactionRuleError(REFUNDED_AMOUNT_MESSAGE);
        }
      }
      const deltas = editDeltas(before, fields);
      for (const accountId of Object.keys(deltas)) {
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) {
          throw new Error('An account used by this transaction no longer exists.');
        }
      }
      tx.update(transactionDoc(uid, id), {
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        ...typeFields(fields),
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/**
 * Deletes a transaction and reverses its effect on the balances, atomically (I-1). An expense
 * with refunds is refused (FR-048). Deleting a refund also lowers the expense's `refundedMinor`
 * (I-6).
 */
export function deleteTransaction(uid: string, id: string): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readExisting(tx, uid, id);
      if (before.type === 'loan' || before.type === 'loanRepayment') {
        throw new TransactionRuleError(LOAN_TRANSACTION_MESSAGE);
      }
      if (!canDeleteExpense(before)) throw new TransactionRuleError(REFUNDED_DELETE_MESSAGE);
      const deltas = deleteDeltas(before);
      for (const accountId of Object.keys(deltas)) {
        // A deleted account cannot be restored; skip it rather than block the delete. Accounts
        // that have transactions are archived, never deleted (I-5), so this is a safeguard.
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) delete deltas[accountId];
      }
      let expenseRef: ReturnType<typeof transactionDoc> | null = null;
      let expenseRefunded = 0;
      if (before.type === 'refund' && before.refundOfId) {
        const expense = await tx.get(transactionDoc(uid, before.refundOfId));
        if (expense.exists()) {
          expenseRef = expense.ref;
          expenseRefunded = toTransaction(expense.id, expense.data()).refundedMinor ?? 0;
        }
      }
      tx.delete(transactionDoc(uid, id));
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
      if (expenseRef) {
        tx.update(expenseRef, {
          refundedMinor: Math.max(0, expenseRefunded - before.amountMinor),
          updatedAt: serverTimestamp(),
        });
      }
    }),
  );
}

/**
 * Sets an account to its real balance by recording an adjustment for the difference (FR-046,
 * I-1). The difference is computed from the balance read inside the transaction, so a stale
 * screen cannot record a wrong amount. Resolves to false, writing nothing, when the balance
 * already matches.
 */
export function createAdjustment(
  uid: string,
  accountId: string,
  actualMinor: number,
  date: Date,
  note: string,
): Promise<boolean> {
  const ref = doc(transactionsCollection(uid));
  return write(() =>
    runTransaction(db, async (tx) => {
      const account = await tx.get(accountDoc(uid, accountId));
      if (!account.exists()) throw new TransactionRuleError('This account no longer exists.');
      const adjustment = adjustmentFor(account.data().balanceMinor as number, actualMinor);
      if (!adjustment) return false;
      tx.set(ref, {
        type: 'adjustment',
        amountMinor: adjustment.amountMinor,
        accountId,
        direction: adjustment.direction,
        date: Timestamp.fromDate(date),
        note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(account.ref, {
        balanceMinor: increment(
          adjustment.direction === 'increase' ? adjustment.amountMinor : -adjustment.amountMinor,
        ),
      });
      return true;
    }),
  );
}

/** Edits an adjustment's amount, direction, date and note; the balance moves by the net change. */
export function updateAdjustment(
  uid: string,
  id: string,
  fields: AdjustmentEditData,
): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readExisting(tx, uid, id);
      if (before.type !== 'adjustment') throw new Error('This is not an adjustment.');
      const deltas = editDeltas(before, {
        type: 'adjustment',
        amountMinor: fields.amountMinor,
        accountId: before.accountId,
        toAccountId: null,
        direction: fields.direction,
      });
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.update(transactionDoc(uid, id), {
        amountMinor: fields.amountMinor,
        direction: fields.direction,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/**
 * Records a refund against an expense (FR-047, FR-048, I-6). One transaction checks the cap,
 * writes the refund with the expense's category, raises `refundedMinor` and the account balance.
 */
export function createRefund(
  uid: string,
  expenseId: string,
  fields: RefundFormData,
): Promise<string> {
  const ref = doc(transactionsCollection(uid));
  return write(() =>
    runTransaction(db, async (tx) => {
      const expenseSnap = await tx.get(transactionDoc(uid, expenseId));
      if (!expenseSnap.exists()) throw new TransactionRuleError('The expense no longer exists.');
      const expense = toTransaction(expenseSnap.id, expenseSnap.data());
      if (expense.type !== 'expense' || !expense.categoryId) {
        throw new TransactionRuleError('Only an expense can be refunded.');
      }
      if (fields.amountMinor > refundCapacity(expense))
        throw new TransactionRuleError(REFUND_CAP_MESSAGE);
      const deltas = balanceDeltas({
        type: 'refund',
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        toAccountId: null,
      });
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.set(ref, {
        type: 'refund',
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        refundOfId: expenseId,
        categoryId: expense.categoryId,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(expenseSnap.ref, {
        refundedMinor: (expense.refundedMinor ?? 0) + fields.amountMinor,
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
      return ref.id;
    }),
  );
}

/** Edits a refund; the expense's `refundedMinor` and the balances move by the net change. */
export function updateRefund(uid: string, id: string, fields: RefundFormData): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readExisting(tx, uid, id);
      if (before.type !== 'refund' || !before.refundOfId) throw new Error('This is not a refund.');
      const expenseSnap = await tx.get(transactionDoc(uid, before.refundOfId));
      if (!expenseSnap.exists()) throw new TransactionRuleError('The expense no longer exists.');
      const expense = toTransaction(expenseSnap.id, expenseSnap.data());
      const refundedAfter = (expense.refundedMinor ?? 0) - before.amountMinor + fields.amountMinor;
      if (refundedAfter > expense.amountMinor) throw new TransactionRuleError(REFUND_CAP_MESSAGE);
      const deltas = editDeltas(before, {
        type: 'refund',
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        toAccountId: null,
      });
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.update(transactionDoc(uid, id), {
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        updatedAt: serverTimestamp(),
      });
      tx.update(expenseSnap.ref, { refundedMinor: refundedAfter, updatedAt: serverTimestamp() });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/** The refunds recorded against one expense, newest first. One equality query, no index. */
export async function getRefundsOf(uid: string, expenseId: string): Promise<Transaction[]> {
  const snapshot = await getDocs(
    query(transactionsCollection(uid), where('refundOfId', '==', expenseId)),
  );
  return snapshot.docs
    .map((d) => toTransaction(d.id, d.data()))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function getTransaction(uid: string, id: string): Promise<Transaction | null> {
  const snapshot = await getDoc(transactionDoc(uid, id));
  return snapshot.exists() ? toTransaction(snapshot.id, snapshot.data()) : null;
}

/** True when the user has at least one transaction. Locks the currency (FR-012). */
export async function hasAnyTransaction(uid: string): Promise<boolean> {
  const snapshot = await getDocs(query(transactionsCollection(uid), limit(1)));
  return !snapshot.empty;
}

export type DateRange = { start: Date; endExclusive: Date };

const rangeConstraints = (range: DateRange): QueryConstraint[] => [
  where('date', '>=', Timestamp.fromDate(range.start)),
  where('date', '<', Timestamp.fromDate(range.endExclusive)),
  orderBy('date', 'desc'),
];

/**
 * Live listener for every transaction in one budget period. Used for the home summary, which
 * must stay correct as the user edits (NFR-004: scoped to the visible period).
 */
export function subscribePeriodTransactions(
  uid: string,
  range: DateRange,
  onTransactions: (transactions: Transaction[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(transactionsCollection(uid), ...rangeConstraints(range)),
    (snapshot) => onTransactions(snapshot.docs.map((d) => toTransaction(d.id, d.data()))),
    onError,
  );
}

/**
 * Every transaction in a date range, once (not live). Reports read the six periods of the trend
 * with this: one date-range query, no composite index, the same shape as the period listener.
 */
export async function getRangeTransactions(uid: string, range: DateRange): Promise<Transaction[]> {
  const snapshot = await getDocs(query(transactionsCollection(uid), ...rangeConstraints(range)));
  return snapshot.docs.map((d) => toTransaction(d.id, d.data()));
}

type Source = {
  constraints: QueryConstraint[];
  cursor: QueryDocumentSnapshot | null;
  done: boolean;
  /** Fetched, passes the client filter, not yet handed out. Sorted newest first. */
  buffer: Transaction[];
};

export type TransactionPage = { items: Transaction[]; hasMore: boolean };

export type TransactionPager = { next: () => Promise<TransactionPage> };

/**
 * Pages through the transactions of one period, newest first, 50 at a time (NFR-004).
 *
 * The server filters on one field (the account, else the category, else the type) together with
 * the date range, which is what the composite indexes cover. Any other filter is applied here.
 * An account filter also matches transfers into the account, which is a second query merged by
 * date, so the pager keeps a buffer per query.
 */
export function createTransactionPager(
  uid: string,
  range: DateRange,
  filter: TransactionFilter,
): TransactionPager {
  const base = rangeConstraints(range);
  const sources: Source[] = [];
  const add = (field: string, value: string) =>
    sources.push({
      constraints: [where(field, '==', value), ...base],
      cursor: null,
      done: false,
      buffer: [],
    });

  if (filter.accountId) {
    add('accountId', filter.accountId);
    // Transfers into the account have no category, so a category filter excludes them.
    if (!filter.categoryId && (!filter.type || filter.type === 'transfer')) {
      add('toAccountId', filter.accountId);
    }
  } else if (filter.categoryId) {
    add('categoryId', filter.categoryId);
  } else if (filter.type) {
    add('type', filter.type);
  } else {
    sources.push({ constraints: base, cursor: null, done: false, buffer: [] });
  }

  async function fill(source: Source): Promise<void> {
    const snapshot = await getDocs(
      query(
        transactionsCollection(uid),
        ...source.constraints,
        ...(source.cursor ? [startAfter(source.cursor)] : []),
        limit(PAGE_SIZE),
      ),
    );
    if (snapshot.docs.length > 0) source.cursor = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.docs.length < PAGE_SIZE) source.done = true;
    for (const d of snapshot.docs) {
      const tx = toTransaction(d.id, d.data());
      if (matchesFilter(tx, filter)) source.buffer.push(tx);
    }
  }

  return {
    async next() {
      const items: Transaction[] = [];
      while (items.length < PAGE_SIZE) {
        // A source with an empty buffer might still hold the newest remaining item.
        for (const source of sources) {
          while (source.buffer.length === 0 && !source.done) await fill(source);
        }
        let best: Source | null = null;
        for (const source of sources) {
          if (source.buffer.length === 0) continue;
          if (!best || source.buffer[0].date > best.buffer[0].date) best = source;
        }
        if (!best) break;
        items.push(best.buffer.shift() as Transaction);
      }
      const hasMore = sources.some((s) => s.buffer.length > 0 || !s.done);
      return { items, hasMore };
    },
  };
}

/** Ids of transactions whose note starts with `prefix`. Used only by the dev sample-data tool. */
export async function findTransactionIdsByNotePrefix(
  uid: string,
  prefix: string,
): Promise<string[]> {
  const snapshot = await getDocs(
    query(
      transactionsCollection(uid),
      where('note', '>=', prefix),
      where('note', '<', `${prefix}`),
    ),
  );
  return snapshot.docs.map((d) => d.id);
}
