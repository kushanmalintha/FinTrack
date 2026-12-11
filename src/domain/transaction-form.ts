import type { ValidationResult } from './auth-schemas';
import { formatMinor, parseAmountToMinor, parseSignedAmountToMinor } from './money';
import type { AdjustmentDirection, TransactionType } from './transactions';

export const NOTE_MAX = 200;

/** The types the add/edit form handles. Adjustments and refunds have their own flows. */
export type FormTransactionType = Extract<TransactionType, 'income' | 'expense' | 'transfer'>;

export const FORM_TRANSACTION_TYPES: readonly { type: FormTransactionType; label: string }[] = [
  { type: 'expense', label: 'Expense' },
  { type: 'income', label: 'Income' },
  { type: 'transfer', label: 'Transfer' },
];

export type TransactionFormInput = {
  type: FormTransactionType;
  amount: string;
  accountId: string;
  toAccountId: string;
  categoryId: string;
  date: Date | null;
  note: string;
};

export type TransactionFormData = {
  type: FormTransactionType;
  amountMinor: number;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  date: Date;
  note: string;
};

/** Validates the add/edit transaction form (FR-040, FR-044). */
export function validateTransactionForm(
  input: TransactionFormInput,
  currencyCode: string,
): ValidationResult<TransactionFormData> {
  const errors: Partial<Record<string, string>> = {};

  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  }
  if (!input.accountId) {
    errors.accountId =
      input.type === 'transfer' ? 'Choose the source account' : 'Choose an account';
  }
  if (input.type === 'transfer') {
    if (!input.toAccountId) errors.toAccountId = 'Choose the destination account';
    else if (input.toAccountId === input.accountId) {
      errors.toAccountId = 'Choose a different account from the source';
    }
  } else if (!input.categoryId) {
    errors.categoryId = 'Choose a category';
  }
  if (!input.date || Number.isNaN(input.date.getTime())) errors.date = 'Choose a date';
  const note = input.note.trim();
  if (note.length > NOTE_MAX) errors.note = `Use at most ${NOTE_MAX} characters`;

  if (Object.keys(errors).length > 0 || amountMinor === null || !input.date) {
    return { ok: false, errors };
  }
  const isTransfer = input.type === 'transfer';
  return {
    ok: true,
    data: {
      type: input.type,
      amountMinor,
      accountId: input.accountId,
      toAccountId: isTransfer ? input.toAccountId : null,
      categoryId: isTransfer ? null : input.categoryId,
      date: input.date,
      note,
    },
  };
}

const noteError = (note: string) =>
  note.length > NOTE_MAX ? `Use at most ${NOTE_MAX} characters` : undefined;

const validDate = (date: Date | null): date is Date => !!date && !Number.isNaN(date.getTime());

export type RefundFormInput = {
  amount: string;
  accountId: string;
  date: Date | null;
  note: string;
};
export type RefundFormData = { amountMinor: number; accountId: string; date: Date; note: string };

/**
 * Validates the refund form (FR-047, FR-048). `maxMinor` is what can still be refunded on the
 * expense (I-6); the repository checks it again inside the write.
 */
export function validateRefundForm(
  input: RefundFormInput,
  currencyCode: string,
  maxMinor: number,
): ValidationResult<RefundFormData> {
  const errors: Partial<Record<string, string>> = {};
  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  } else if (amountMinor > maxMinor) {
    errors.amount = `At most ${formatMinor(maxMinor, currencyCode)} can still be refunded`;
  }
  if (!input.accountId) errors.accountId = 'Choose an account';
  if (!validDate(input.date)) errors.date = 'Choose a date';
  const note = input.note.trim();
  const noteMessage = noteError(note);
  if (noteMessage) errors.note = noteMessage;
  if (Object.keys(errors).length > 0 || amountMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return { ok: true, data: { amountMinor, accountId: input.accountId, date: input.date, note } };
}

export type AdjustmentFormInput = { actualBalance: string; date: Date | null; note: string };
export type AdjustmentFormData = { actualMinor: number; date: Date; note: string };

/** Validates "set the real balance" (FR-046). The balance may be negative. */
export function validateAdjustmentForm(
  input: AdjustmentFormInput,
  currencyCode: string,
): ValidationResult<AdjustmentFormData> {
  const errors: Partial<Record<string, string>> = {};
  const actualMinor = parseSignedAmountToMinor(input.actualBalance.trim(), currencyCode);
  if (actualMinor === null) errors.actualBalance = 'Enter a valid balance, for example 1250.50';
  if (!validDate(input.date)) errors.date = 'Choose a date';
  const note = input.note.trim();
  const noteMessage = noteError(note);
  if (noteMessage) errors.note = noteMessage;
  if (Object.keys(errors).length > 0 || actualMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return { ok: true, data: { actualMinor, date: input.date, note } };
}

export type AdjustmentEditInput = {
  amount: string;
  direction: AdjustmentDirection;
  date: Date | null;
  note: string;
};
export type AdjustmentEditData = {
  amountMinor: number;
  direction: AdjustmentDirection;
  date: Date;
  note: string;
};

/** Validates editing an existing adjustment's amount, direction, date and note. */
export function validateAdjustmentEdit(
  input: AdjustmentEditInput,
  currencyCode: string,
): ValidationResult<AdjustmentEditData> {
  const errors: Partial<Record<string, string>> = {};
  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  }
  if (!validDate(input.date)) errors.date = 'Choose a date';
  const note = input.note.trim();
  const noteMessage = noteError(note);
  if (noteMessage) errors.note = noteMessage;
  if (Object.keys(errors).length > 0 || amountMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return { ok: true, data: { amountMinor, direction: input.direction, date: input.date, note } };
}
