import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';

import { balanceAfterOpeningChange, type Account, type AccountType } from '@/domain/accounts';

import { db } from './firebase';
import { write } from './write';

export type AccountFields = {
  name: string;
  type: AccountType;
  openingBalanceMinor: number;
};

const accountsCollection = (uid: string) => collection(db, 'users', uid, 'accounts');
const accountDoc = (uid: string, id: string) => doc(db, 'users', uid, 'accounts', id);

function toAccount(id: string, data: DocumentData): Account {
  const createdAt = data.createdAt;
  return {
    id,
    name: data.name,
    type: data.type,
    openingBalanceMinor: data.openingBalanceMinor,
    balanceMinor: data.balanceMinor,
    archived: data.archived === true,
    createdAt: createdAt && typeof createdAt.toDate === 'function' ? createdAt.toDate() : null,
  };
}

export function subscribeAccounts(
  uid: string,
  onAccounts: (accounts: Account[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    accountsCollection(uid),
    (snapshot) => onAccounts(snapshot.docs.map((d) => toAccount(d.id, d.data()))),
    onError,
  );
}

/** A new account starts with a balance equal to its opening balance (I-1). */
export function createAccount(uid: string, fields: AccountFields): Promise<void> {
  const ref = doc(accountsCollection(uid));
  return write(() =>
    setDoc(ref, {
      name: fields.name,
      type: fields.type,
      openingBalanceMinor: fields.openingBalanceMinor,
      balanceMinor: fields.openingBalanceMinor,
      archived: false,
      createdAt: serverTimestamp(),
    }),
  );
}

/**
 * Edits an account. A changed opening balance moves the current balance by the same amount, in
 * one transaction, so the balance stays equal to opening balance plus transactions (I-1).
 */
export function updateAccount(uid: string, id: string, fields: AccountFields): Promise<void> {
  const ref = accountDoc(uid, id);
  return write(() =>
    runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) {
        throw new Error('This account no longer exists.');
      }
      const current = snapshot.data();
      tx.update(ref, {
        name: fields.name,
        type: fields.type,
        openingBalanceMinor: fields.openingBalanceMinor,
        balanceMinor: balanceAfterOpeningChange(
          current.balanceMinor,
          current.openingBalanceMinor,
          fields.openingBalanceMinor,
        ),
      });
    }),
  );
}

export function setAccountArchived(uid: string, id: string, archived: boolean): Promise<void> {
  return write(() => updateDoc(accountDoc(uid, id), { archived }));
}

export function deleteAccount(uid: string, id: string): Promise<void> {
  return write(() => deleteDoc(accountDoc(uid, id)));
}

/**
 * True when any transaction uses the account, as its account or as a transfer destination
 * (I-5, FR-021). A loan's principal and every repayment are transactions with an `accountId`, so loans are already covered (M5).
 */
export async function isAccountInUse(uid: string, id: string): Promise<boolean> {
  const transactions = collection(db, 'users', uid, 'transactions');
  const asSource = await getDocs(query(transactions, where('accountId', '==', id), limit(1)));
  if (!asSource.empty) return true;
  const asTarget = await getDocs(query(transactions, where('toAccountId', '==', id), limit(1)));
  if (!asTarget.empty) return true;
  // A recurring rule that uses the account keeps it from being deleted (I-5, M8).
  const rules = collection(db, 'users', uid, 'recurring');
  const byRule = await getDocs(query(rules, where('accountId', '==', id), limit(1)));
  return !byRule.empty;
}
