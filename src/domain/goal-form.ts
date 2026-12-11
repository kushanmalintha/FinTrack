import type { ValidationResult } from './auth-schemas';
import type { ContributionDirection } from './goals';
import { formatMinor, parseAmountToMinor } from './money';
import { NOTE_MAX } from './transaction-form';

export const GOAL_NAME_MAX = 60;

export type GoalFormInput = {
  name: string;
  target: string;
  targetDate: Date | null;
};

export type GoalFormData = {
  name: string;
  targetMinor: number;
  targetDate: Date | null;
};

const validDate = (date: Date | null): date is Date => !!date && !Number.isNaN(date.getTime());

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Validates the goal form (FR-060). `now` is injectable for tests. */
export function validateGoalForm(
  input: GoalFormInput,
  currencyCode: string,
  now: Date = new Date(),
): ValidationResult<GoalFormData> {
  const errors: Partial<Record<string, string>> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Enter a name';
  else if (name.length > GOAL_NAME_MAX) errors.name = `Use at most ${GOAL_NAME_MAX} characters`;
  const targetMinor = parseAmountToMinor(input.target, currencyCode);
  if (targetMinor === null || targetMinor <= 0) {
    errors.target = 'Enter a target greater than zero, for example 1500.00';
  }
  if (input.targetDate !== null) {
    if (!validDate(input.targetDate)) errors.targetDate = 'Choose a valid target date';
    else if (startOfDay(input.targetDate) < startOfDay(now)) {
      errors.targetDate = 'The target date cannot be in the past';
    }
  }
  if (Object.keys(errors).length > 0 || targetMinor === null) return { ok: false, errors };
  return { ok: true, data: { name, targetMinor, targetDate: input.targetDate } };
}

export type ContributionFormInput = {
  direction: ContributionDirection;
  amount: string;
  date: Date | null;
  note: string;
};

export type ContributionFormData = {
  direction: ContributionDirection;
  amountMinor: number;
  date: Date;
  note: string;
};

/** Validates a contribution. `savedMinor` caps a withdrawal (FR-061). */
export function validateContributionForm(
  input: ContributionFormInput,
  currencyCode: string,
  savedMinor: number,
): ValidationResult<ContributionFormData> {
  const errors: Partial<Record<string, string>> = {};
  const amountMinor = parseAmountToMinor(input.amount, currencyCode);
  if (amountMinor === null || amountMinor <= 0) {
    errors.amount = 'Enter an amount greater than zero, for example 12.50';
  } else if (input.direction === 'withdraw' && amountMinor > savedMinor) {
    errors.amount = `At most ${formatMinor(savedMinor, currencyCode)} is saved`;
  }
  if (!validDate(input.date)) errors.date = 'Choose a date';
  const note = input.note.trim();
  if (note.length > NOTE_MAX) errors.note = `Use at most ${NOTE_MAX} characters`;
  if (Object.keys(errors).length > 0 || amountMinor === null || !validDate(input.date)) {
    return { ok: false, errors };
  }
  return { ok: true, data: { direction: input.direction, amountMinor, date: input.date, note } };
}
