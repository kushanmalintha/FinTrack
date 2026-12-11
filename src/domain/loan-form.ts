import type { ValidationResult } from './auth-schemas';
import type { LoanKind } from './loans';
import { formatMinor, parseAmountToMinor } from './money';
import { NOTE_MAX } from './transaction-form';

export const COUNTERPARTY_MAX = 80;

export type LoanFormInput = {
  kind: LoanKind;
  counterparty: string;
  amount: string;
  accountId: string;
  date: Date | null;
  dueDate: Date | null;
  note: string;
};

export type LoanFormData = {
  kind: LoanKind;
  counterparty: string;
  principalMinor: number;
  accountId: string;
  date: Date;
  dueDate: Date | null;
  note: string;
};

const validDate = (date: Date | null): date is Date => !!date && !Number.isNaN(date.getTime());

/** Validates the loan form (FR-110). */
export function validateLoanForm(
  input: LoanFormInput,
  currencyCode: string,
): ValidationResult<LoanFormData> {
  const errors: Partial<Record<string, string>> = {};
  const counterparty = input.counterparty.trim();
  if (!counterparty) errors.counterparty = 'Enter a name';
  else if (counterparty.length > COUNTERPARTY_MAX) {
    errors.counterparty = `Use at most ${COUNTERPARTY_MAX} characters`;
  }
  const principalMinor = parseAmountToMinor(input.amount, currencyCode);
  if (principalMinor === null || principalMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  }
  if (!input.accountId) errors.accountId = 'Choose an account';
  if (!validDate(input.date)) errors.date = 'Choose a date';
  if (input.dueDate !== null) {
    if (!validDate(input.dueDate)) errors.dueDate = 'Choose a valid due date';
    else if (validDate(input.date) && input.dueDate.getTime() < startOfDay(input.date)) {
      errors.dueDate = 'The due date cannot be before the loan date';
    }
  }
  const note = input.note.trim();
  if (note.length > NOTE_MAX) errors.note = `Use at most ${NOTE_MAX} characters`;

  if (Object.keys(errors).length > 0 || principalMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: {
      kind: input.kind,
      counterparty,
      principalMinor,
      accountId: input.accountId,
      date: input.date,
      dueDate: input.dueDate,
      note,
    },
  };
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export type RepaymentFormInput = {
  amount: string;
  accountId: string;
  date: Date | null;
  note: string;
};

export type RepaymentFormData = {
  amountMinor: number;
  accountId: string;
  date: Date;
  note: string;
};

/** Validates a repayment. `maxMinor` is what is still outstanding (FR-113, I-7). */
export function validateRepaymentForm(
  input: RepaymentFormInput,
  currencyCode: string,
  maxMinor: number,
): ValidationResult<RepaymentFormData> {
  const errors: Partial<Record<string, string>> = {};
  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  } else if (amountMinor > maxMinor) {
    errors.amount = `At most ${formatMinor(maxMinor, currencyCode)} is outstanding`;
  }
  if (!input.accountId) errors.accountId = 'Choose an account';
  if (!validDate(input.date)) errors.date = 'Choose a date';
  const note = input.note.trim();
  if (note.length > NOTE_MAX) errors.note = `Use at most ${NOTE_MAX} characters`;
  if (Object.keys(errors).length > 0 || amountMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return { ok: true, data: { amountMinor, accountId: input.accountId, date: input.date, note } };
}
