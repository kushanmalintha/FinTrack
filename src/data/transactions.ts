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

import type { TransactionFormData } from '@/domain/transaction-form';
import {
  balanceDeltas,
  deleteDeltas,
  editDeltas,
  matchesFilter,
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

const transactionsCollection = (uid: string) => collection(db, 'users', uid, 'transactions');
const transactionDoc = (uid: string, id: string) => doc(db, 'users', uid, 'transactions', id);
const accountDoc = (uid: string, id: string) => doc(db, 'users', uid, 'accounts', id);

function toTransaction(id: string, data: DocumentData): Transaction {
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
  };
}

/** The fields that depend on the type. Rules (D-023) reject extras, so only the right ones. */
function typeFields(fields: TransactionFields): Record<string, unknown> {
  if (fields.type === 'transfer') return { toAccountId: fields.toAccountId };
  return { categoryId: fields.categoryId };
}

function applyDeltas(
  uid: string,
  deltas: BalanceDeltas,
  update: (ref: ReturnType<typeof accountDoc>, data: { balanceMinor: FieldValue }) => void,
): void {
  for (const [accountId, delta] of Object.entries(deltas)) {
    update(accountDoc(uid, accountId), { balanceMinor: increment(delta) });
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
      if (before.type !== fields.type) throw new Error('The type of a transaction cannot change.');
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

/** Deletes a transaction and reverses its effect on the balances, atomically (I-1). */
export function deleteTransaction(uid: string, id: string): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readExisting(tx, uid, id);
      const deltas = deleteDeltas(before);
      for (const accountId of Object.keys(deltas)) {
        // A deleted account cannot be restored; skip it rather than block the delete. Accounts
        // that have transactions are archived, never deleted (I-5), so this is a safeguard.
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) delete deltas[accountId];
      }
      tx.delete(transactionDoc(uid, id));
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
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
