/**
 * Budget periods (D-018). A period starts on the user's start day (1 to 28) and ends the day
 * before that day in the next month. It is named after the month in which it ends. All dates are
 * local calendar dates. Periods are computed, never stored on transactions.
 */

export type BudgetPeriod = {
  /** First instant of the period (local midnight, inclusive). */
  start: Date;
  /** First instant after the period (local midnight, exclusive). */
  endExclusive: Date;
  /** `YYYY-MM` of the month in which the period ends. */
  periodKey: string;
};

export const MIN_START_DAY = 1;
export const MAX_START_DAY = 28;

export function isValidStartDay(day: number): boolean {
  return Number.isInteger(day) && day >= MIN_START_DAY && day <= MAX_START_DAY;
}

function key(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function periodFor(date: Date, startDay: number): BudgetPeriod {
  if (!isValidStartDay(startDay)) throw new RangeError(`Invalid budget start day: ${startDay}`);
  const y = date.getFullYear();
  const m = date.getMonth();
  // Start day 1 is the calendar month; otherwise a date before the start day belongs to the
  // period that began last month.
  const startMonth = date.getDate() >= startDay ? m : m - 1;
  const start = new Date(y, startMonth, startDay);
  const endExclusive = new Date(y, startMonth + 1, startDay);
  // The period ends the day before endExclusive. Its name is the month of that last day.
  const lastDay = new Date(y, startMonth + 1, startDay - 1);
  return {
    start,
    endExclusive,
    periodKey: key(lastDay.getFullYear(), lastDay.getMonth()),
  };
}

export function currentPeriod(now: Date, startDay: number): BudgetPeriod {
  return periodFor(now, startDay);
}

/** The period `n` periods after (or before, if negative) the given one. */
export function shiftPeriod(period: BudgetPeriod, n: number, startDay: number): BudgetPeriod {
  const s = period.start;
  return periodFor(new Date(s.getFullYear(), s.getMonth() + n, startDay), startDay);
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "February 2027" for the period whose key is 2027-02. */
export function periodLabel(period: BudgetPeriod): string {
  const [year, month] = period.periodKey.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}
