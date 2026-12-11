import type { ValidationResult } from './auth-schemas';
import { parseAmountToMinor } from './money';
import type { TransactionType } from './transactions';

export const NOTE_MAX = 200;

export type TransactionFormInput = {
  type: TransactionType;
  amount: string;
  accountId: string;
  toAccountId: string;
  categoryId: string;
  date: Date | null;
  note: string;
};

export type TransactionFormData = {
  type: TransactionType;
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
