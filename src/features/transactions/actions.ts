import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from '@/data/transactions';
import type { Transaction } from '@/domain/transactions';
import { validateTransactionForm, type TransactionFormInput } from '@/domain/transaction-form';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

export async function addTransaction(
  uid: string,
  currency: string,
  input: TransactionFormInput,
): Promise<ActionResult> {
  const parsed = validateTransactionForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createTransaction(uid, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function saveTransaction(
  uid: string,
  id: string,
  currency: string,
  input: TransactionFormInput,
): Promise<ActionResult> {
  const parsed = validateTransactionForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateTransaction(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeTransaction(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteTransaction(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** Loads one transaction for the edit screen. Null when it no longer exists or cannot be read. */
export async function loadTransaction(uid: string, id: string): Promise<Transaction | null> {
  try {
    return await getTransaction(uid, id);
  } catch {
    return null;
  }
}
