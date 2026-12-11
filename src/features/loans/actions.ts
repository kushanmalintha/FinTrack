import {
  createLoan,
  createRepayment,
  deleteLoan,
  deleteRepayment,
  getRepaymentsOf,
  updateLoan,
  updateRepayment,
} from '@/data/loans';
import {
  validateLoanForm,
  validateRepaymentForm,
  type LoanFormInput,
  type RepaymentFormInput,
} from '@/domain/loan-form';
import type { Transaction } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

export async function addLoan(
  uid: string,
  currency: string,
  input: LoanFormInput,
): Promise<ActionResult> {
  const parsed = validateLoanForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createLoan(uid, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function saveLoan(
  uid: string,
  id: string,
  currency: string,
  input: LoanFormInput,
): Promise<ActionResult> {
  const parsed = validateLoanForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateLoan(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeLoan(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteLoan(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** `maxMinor` is the loan's outstanding amount (I-7); the repository checks it again. */
export async function addRepayment(
  uid: string,
  loanId: string,
  currency: string,
  maxMinor: number,
  input: RepaymentFormInput,
): Promise<ActionResult> {
  const parsed = validateRepaymentForm(input, currency, maxMinor);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createRepayment(uid, loanId, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** `maxMinor` for an edit is the outstanding amount plus this repayment's own amount. */
export async function saveRepayment(
  uid: string,
  id: string,
  currency: string,
  maxMinor: number,
  input: RepaymentFormInput,
): Promise<ActionResult> {
  const parsed = validateRepaymentForm(input, currency, maxMinor);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateRepayment(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeRepayment(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteRepayment(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** The repayments of a loan, or null when they cannot be read. */
export async function loadRepayments(uid: string, loanId: string): Promise<Transaction[] | null> {
  try {
    return await getRepaymentsOf(uid, loanId);
  } catch {
    return null;
  }
}
