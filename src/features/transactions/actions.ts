import {
  createAdjustment,
  createRefund,
  createTransaction,
  deleteTransaction,
  getRefundsOf,
  getTransaction,
  updateAdjustment,
  updateRefund,
  updateTransaction,
} from '@/data/transactions';
import { refundCapacity, type Transaction } from '@/domain/transactions';
import {
  validateAdjustmentEdit,
  validateAdjustmentForm,
  validateRefundForm,
  validateTransactionForm,
  type AdjustmentEditInput,
  type AdjustmentFormInput,
  type RefundFormInput,
  type TransactionFormInput,
} from '@/domain/transaction-form';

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

/** The result of "set the real balance": `unchanged` means nothing was recorded (FR-046). */
export type AdjustResult = ActionResult & { unchanged?: boolean };

export async function adjustBalance(
  uid: string,
  accountId: string,
  currency: string,
  input: AdjustmentFormInput,
): Promise<AdjustResult> {
  const parsed = validateAdjustmentForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    const recorded = await createAdjustment(
      uid,
      accountId,
      parsed.data.actualMinor,
      parsed.data.date,
      parsed.data.note,
    );
    return { ok: true, unchanged: !recorded };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function saveAdjustment(
  uid: string,
  id: string,
  currency: string,
  input: AdjustmentEditInput,
): Promise<ActionResult> {
  const parsed = validateAdjustmentEdit(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateAdjustment(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** Records a refund. `maxMinor` is the expense's remaining refundable amount (I-6). */
export async function addRefund(
  uid: string,
  expenseId: string,
  currency: string,
  maxMinor: number,
  input: RefundFormInput,
): Promise<ActionResult> {
  const parsed = validateRefundForm(input, currency, maxMinor);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createRefund(uid, expenseId, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** `maxMinor` for an edit is the expense's remaining capacity plus this refund's own amount. */
export async function saveRefund(
  uid: string,
  id: string,
  currency: string,
  maxMinor: number,
  input: RefundFormInput,
): Promise<ActionResult> {
  const parsed = validateRefundForm(input, currency, maxMinor);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateRefund(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export type ExpenseRefunds = { refunds: Transaction[]; remainingMinor: number };

/** The refunds on an expense and how much can still be refunded. Null when it cannot be read. */
export async function loadExpenseRefunds(
  uid: string,
  expense: Transaction,
): Promise<ExpenseRefunds | null> {
  try {
    const refunds = await getRefundsOf(uid, expense.id);
    return { refunds, remainingMinor: refundCapacity(expense) };
  } catch {
    return null;
  }
}
