import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
  type Transaction as FirestoreTransaction,
} from 'firebase/firestore';

import type { LoanFormData, RepaymentFormData } from '@/domain/loan-form';
import {
  canChangeLoan,
  loanStatusFor,
  outstandingMinor,
  principalTransactionId,
  type Loan,
} from '@/domain/loans';
import {
  balanceDeltas,
  deleteDeltas,
  editDeltas,
  TransactionRuleError,
  type Transaction,
} from '@/domain/transactions';

import { db } from './firebase';
import {
  accountDoc,
  applyDeltas,
  assertAccountsExist,
  toTransaction,
  transactionDoc,
  transactionsCollection,
} from './transactions';
import { write } from './write';

const OVER_REPAYMENT_MESSAGE = 'A repayment cannot be more than what is still outstanding.';
const HAS_REPAYMENTS_MESSAGE =
  'This loan has repayments. Delete its repayments first, then change or delete the loan.';
const LOAN_MISSING_MESSAGE = 'This loan no longer exists.';

const loansCollection = (uid: string) => collection(db, 'users', uid, 'loans');
const loanDoc = (uid: string, id: string) => doc(db, 'users', uid, 'loans', id);

function toDate(value: unknown, fallback: Date | null): Date | null {
  return value && typeof (value as Timestamp).toDate === 'function'
    ? (value as Timestamp).toDate()
    : fallback;
}

function toLoan(id: string, data: DocumentData): Loan {
  return {
    id,
    counterparty: data.counterparty,
    kind: data.kind,
    principalMinor: data.principalMinor,
    repaidMinor: data.repaidMinor,
    accountId: data.accountId,
    date: toDate(data.date, new Date(0)) as Date,
    dueDate: toDate(data.dueDate, null),
    note: typeof data.note === 'string' ? data.note : '',
    status: data.status === 'settled' ? 'settled' : 'open',
  };
}

export function subscribeLoans(
  uid: string,
  onLoans: (loans: Loan[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    loansCollection(uid),
    (snapshot) => onLoans(snapshot.docs.map((d) => toLoan(d.id, d.data()))),
    onError,
  );
}

async function readLoan(tx: FirestoreTransaction, uid: string, id: string) {
  const snapshot = await tx.get(loanDoc(uid, id));
  if (!snapshot.exists()) throw new TransactionRuleError(LOAN_MISSING_MESSAGE);
  return { ref: snapshot.ref, loan: toLoan(snapshot.id, snapshot.data()) };
}

async function readTransaction(
  tx: FirestoreTransaction,
  uid: string,
  id: string,
): Promise<Transaction> {
  const snapshot = await tx.get(transactionDoc(uid, id));
  if (!snapshot.exists()) throw new TransactionRuleError('This transaction no longer exists.');
  return toTransaction(snapshot.id, snapshot.data());
}

export async function getLoan(uid: string, id: string): Promise<Loan | null> {
  const snapshot = await getDoc(loanDoc(uid, id));
  return snapshot.exists() ? toLoan(snapshot.id, snapshot.data()) : null;
}

/** The repayments recorded against one loan, newest first. One equality query, no index. */
export async function getRepaymentsOf(uid: string, loanId: string): Promise<Transaction[]> {
  const snapshot = await getDocs(query(transactionsCollection(uid), where('loanId', '==', loanId)));
  return snapshot.docs
    .map((d) => toTransaction(d.id, d.data()))
    .filter((t) => t.type === 'loanRepayment')
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

/**
 * Records a loan and its principal transaction and moves the account balance, in one atomic write
 * (I-7, I-1). Lending lowers the balance, borrowing raises it (D-023).
 */
export function createLoan(uid: string, fields: LoanFormData): Promise<string> {
  const ref = doc(loansCollection(uid));
  const principalRef = transactionDoc(uid, principalTransactionId(ref.id));
  const deltas = balanceDeltas({
    type: 'loan',
    amountMinor: fields.principalMinor,
    accountId: fields.accountId,
    toAccountId: null,
    loanKind: fields.kind,
  });
  return write(() =>
    runTransaction(db, async (tx) => {
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.set(ref, {
        counterparty: fields.counterparty,
        kind: fields.kind,
        principalMinor: fields.principalMinor,
        repaidMinor: 0,
        accountId: fields.accountId,
        date: Timestamp.fromDate(fields.date),
        ...(fields.dueDate ? { dueDate: Timestamp.fromDate(fields.dueDate) } : {}),
        note: fields.note,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      tx.set(principalRef, {
        type: 'loan',
        amountMinor: fields.principalMinor,
        accountId: fields.accountId,
        loanId: ref.id,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
      return ref.id;
    }),
  );
}

/**
 * Edits a loan that has no repayments (FR-113). The principal transaction and the balances move
 * by the net change. The kind cannot change; delete and recreate instead.
 */
export function updateLoan(uid: string, id: string, fields: LoanFormData): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref, loan } = await readLoan(tx, uid, id);
      if (!canChangeLoan(loan)) throw new TransactionRuleError(HAS_REPAYMENTS_MESSAGE);
      if (fields.kind !== loan.kind) {
        throw new TransactionRuleError(
          'The kind of a loan cannot change. Delete it and add again.',
        );
      }
      const principal = await readTransaction(tx, uid, principalTransactionId(id));
      const deltas = editDeltas(
        { ...principal, loanKind: loan.kind },
        {
          type: 'loan',
          amountMinor: fields.principalMinor,
          accountId: fields.accountId,
          toAccountId: null,
          loanKind: loan.kind,
        },
      );
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.update(ref, {
        counterparty: fields.counterparty,
        principalMinor: fields.principalMinor,
        accountId: fields.accountId,
        date: Timestamp.fromDate(fields.date),
        dueDate: fields.dueDate ? Timestamp.fromDate(fields.dueDate) : null,
        note: fields.note,
        status: loanStatusFor(fields.principalMinor, 0),
      });
      tx.update(transactionDoc(uid, principalTransactionId(id)), {
        amountMinor: fields.principalMinor,
        accountId: fields.accountId,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        updatedAt: serverTimestamp(),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/** Deletes a loan with no repayments, its principal transaction and its balance effect. */
export function deleteLoan(uid: string, id: string): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref, loan } = await readLoan(tx, uid, id);
      if (!canChangeLoan(loan)) throw new TransactionRuleError(HAS_REPAYMENTS_MESSAGE);
      const principal = await readTransaction(tx, uid, principalTransactionId(id));
      const deltas = deleteDeltas({ ...principal, loanKind: loan.kind });
      for (const accountId of Object.keys(deltas)) {
        // Accounts with transactions are archived, never deleted (I-5); skip a missing one.
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) delete deltas[accountId];
      }
      tx.delete(transactionDoc(uid, principalTransactionId(id)));
      tx.delete(ref);
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/**
 * Records a repayment: refuses more than is outstanding, then writes the repayment, the loan's
 * `repaidMinor` and `status`, and the balance together (I-7, FR-111, FR-113).
 */
export function createRepayment(
  uid: string,
  loanId: string,
  fields: RepaymentFormData,
): Promise<string> {
  const ref = doc(transactionsCollection(uid));
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref: loanRef, loan } = await readLoan(tx, uid, loanId);
      if (fields.amountMinor > outstandingMinor(loan)) {
        throw new TransactionRuleError(OVER_REPAYMENT_MESSAGE);
      }
      const deltas = balanceDeltas({
        type: 'loanRepayment',
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        toAccountId: null,
        loanKind: loan.kind,
      });
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      const repaidMinor = loan.repaidMinor + fields.amountMinor;
      tx.set(ref, {
        type: 'loanRepayment',
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        loanId,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(loanRef, {
        repaidMinor,
        status: loanStatusFor(loan.principalMinor, repaidMinor),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
      return ref.id;
    }),
  );
}

/** Edits a repayment; the loan's totals and the balances move by the net change. */
export function updateRepayment(uid: string, id: string, fields: RepaymentFormData): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readTransaction(tx, uid, id);
      if (before.type !== 'loanRepayment' || !before.loanId) {
        throw new TransactionRuleError('This is not a repayment.');
      }
      const { ref: loanRef, loan } = await readLoan(tx, uid, before.loanId);
      const repaidMinor = loan.repaidMinor - before.amountMinor + fields.amountMinor;
      if (repaidMinor > loan.principalMinor) throw new TransactionRuleError(OVER_REPAYMENT_MESSAGE);
      const deltas = editDeltas(
        { ...before, loanKind: loan.kind },
        {
          type: 'loanRepayment',
          amountMinor: fields.amountMinor,
          accountId: fields.accountId,
          toAccountId: null,
          loanKind: loan.kind,
        },
      );
      await assertAccountsExist(tx, uid, Object.keys(deltas));
      tx.update(transactionDoc(uid, id), {
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
        updatedAt: serverTimestamp(),
      });
      tx.update(loanRef, {
        repaidMinor,
        status: loanStatusFor(loan.principalMinor, repaidMinor),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}

/** Deletes a repayment, reverses its balance effect and reopens the loan if it was settled. */
export function deleteRepayment(uid: string, id: string): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const before = await readTransaction(tx, uid, id);
      if (before.type !== 'loanRepayment' || !before.loanId) {
        throw new TransactionRuleError('This is not a repayment.');
      }
      const { ref: loanRef, loan } = await readLoan(tx, uid, before.loanId);
      const deltas = deleteDeltas({ ...before, loanKind: loan.kind });
      for (const accountId of Object.keys(deltas)) {
        if (!(await tx.get(accountDoc(uid, accountId))).exists()) delete deltas[accountId];
      }
      const repaidMinor = Math.max(0, loan.repaidMinor - before.amountMinor);
      tx.delete(transactionDoc(uid, id));
      tx.update(loanRef, {
        repaidMinor,
        status: loanStatusFor(loan.principalMinor, repaidMinor),
      });
      applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
    }),
  );
}
