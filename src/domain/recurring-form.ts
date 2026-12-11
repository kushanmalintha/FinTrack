import type { ValidationResult } from './auth-schemas';
import { parseAmountToMinor } from './money';
import type { Frequency } from './recurrence';
import { startOfDay } from './recurrence';
import { MAX_REMINDER_DAYS, type RecurringType } from './recurring';

export type RecurringFormInput = {
  type: RecurringType;
  amount: string;
  accountId: string;
  categoryId: string;
  frequency: Frequency;
  startDate: Date | null;
  endDate: Date | null;
  reminderOn: boolean;
  /** Days before the due day, as typed or chosen. */
  reminderDays: number;
};

export type RecurringFormData = {
  type: RecurringType;
  amountMinor: number;
  accountId: string;
  categoryId: string;
  frequency: Frequency;
  startDate: Date;
  endDate: Date | null;
  reminderDaysBefore: number | null;
};

const validDate = (date: Date | null): date is Date => !!date && !Number.isNaN(date.getTime());

/** Validates a recurring rule (FR-070, FR-072). A start date in the past is allowed (FR-071). */
export function validateRecurringForm(
  input: RecurringFormInput,
  currencyCode: string,
): ValidationResult<RecurringFormData> {
  const errors: Partial<Record<string, string>> = {};
  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  }
  if (!input.accountId) errors.accountId = 'Choose an account';
  if (!input.categoryId) errors.categoryId = 'Choose a category';
  if (!validDate(input.startDate)) errors.startDate = 'Choose a start date';
  if (input.endDate !== null) {
    if (!validDate(input.endDate)) errors.endDate = 'Choose a valid end date';
    else if (
      validDate(input.startDate) &&
      startOfDay(input.endDate).getTime() < startOfDay(input.startDate).getTime()
    ) {
      errors.endDate = 'The end date cannot be before the start date';
    }
  }
  if (
    input.reminderOn &&
    (!Number.isInteger(input.reminderDays) ||
      input.reminderDays < 0 ||
      input.reminderDays > MAX_REMINDER_DAYS)
  ) {
    errors.reminderDays = `Choose 0 to ${MAX_REMINDER_DAYS} days`;
  }
  if (Object.keys(errors).length > 0 || amountMinor === null || !validDate(input.startDate)) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: {
      type: input.type,
      amountMinor,
      accountId: input.accountId,
      categoryId: input.categoryId,
      frequency: input.frequency,
      startDate: startOfDay(input.startDate),
      endDate: input.endDate ? startOfDay(input.endDate) : null,
      reminderDaysBefore: input.reminderOn ? input.reminderDays : null,
    },
  };
}
