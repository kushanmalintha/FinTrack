/**
 * Recurrence date maths (FR-070, FR-074). Pure and local-time. Every occurrence is computed from
 * the rule's start date, never from the previous occurrence, so a monthly rule that starts on the
 * 31st gives Jan 31, Feb 28 or 29, Mar 31 without drifting. Budget periods play no part.
 */
export type Frequency = 'weekly' | 'monthly' | 'yearly';

export const FREQUENCIES: readonly { frequency: Frequency; label: string }[] = [
  { frequency: 'weekly', label: 'Weekly' },
  { frequency: 'monthly', label: 'Monthly' },
  { frequency: 'yearly', label: 'Yearly' },
];

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Local midnight of the date's day. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** `YYYY-MM-DD` in local time. Used in generated transaction ids (I-4), so devices agree. */
export function dueKey(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** The n-th occurrence (n = 0 is the start date itself), at local midnight. */
export function occurrenceAt(start: Date, frequency: Frequency, n: number): Date {
  const y = start.getFullYear();
  const m = start.getMonth();
  const d = start.getDate();
  if (frequency === 'weekly') return new Date(y, m, d + 7 * n);
  if (frequency === 'monthly') {
    const total = m + n;
    const year = y + Math.floor(total / 12);
    const month = ((total % 12) + 12) % 12;
    return new Date(year, month, Math.min(d, daysInMonth(year, month)));
  }
  const year = y + n;
  return new Date(year, m, Math.min(d, daysInMonth(year, m)));
}

function estimateIndex(start: Date, frequency: Frequency, after: Date): number {
  if (frequency === 'weekly') {
    return Math.floor((startOfDay(after).getTime() - startOfDay(start).getTime()) / (7 * DAY_MS));
  }
  if (frequency === 'monthly') {
    return (after.getFullYear() - start.getFullYear()) * 12 + after.getMonth() - start.getMonth();
  }
  return after.getFullYear() - start.getFullYear();
}

/** The first occurrence strictly after the given day. */
export function nextOccurrenceAfter(start: Date, frequency: Frequency, after: Date): Date {
  const limit = startOfDay(after).getTime();
  let n = Math.max(0, estimateIndex(start, frequency, after));
  // The estimate can be off by one in either direction; settle on the exact index.
  while (n > 0 && occurrenceAt(start, frequency, n - 1).getTime() > limit) n -= 1;
  while (occurrenceAt(start, frequency, n).getTime() <= limit) n += 1;
  return occurrenceAt(start, frequency, n);
}

/** The first occurrence on or after the given day. Used when a paused rule resumes. */
export function firstOccurrenceOnOrAfter(start: Date, frequency: Frequency, day: Date): Date {
  return nextOccurrenceAfter(start, frequency, addDays(startOfDay(day), -1));
}

export type ScheduleShape = {
  frequency: Frequency;
  startDate: Date;
  endDate: Date | null;
  nextDueDate: Date;
};

/** A rule is ended once its next occurrence falls after the end date (FR-070). */
export function isEnded(rule: Pick<ScheduleShape, 'endDate' | 'nextDueDate'>): boolean {
  return (
    rule.endDate !== null &&
    startOfDay(rule.nextDueDate).getTime() > startOfDay(rule.endDate).getTime()
  );
}

/**
 * The occurrences that are due on or before `today`, oldest first, from `nextDueDate`. Stops at
 * the end date and after `cap` occurrences (FR-071).
 */
export function occurrencesDue(rule: ScheduleShape, today: Date, cap: number): Date[] {
  const limit = startOfDay(today).getTime();
  const out: Date[] = [];
  let due = startOfDay(rule.nextDueDate);
  while (out.length < cap && due.getTime() <= limit && !isEnded({ ...rule, nextDueDate: due })) {
    out.push(due);
    due = nextOccurrenceAfter(rule.startDate, rule.frequency, due);
  }
  return out;
}

/** The next `count` occurrences from `nextDueDate`, not past the end date. For reminders. */
export function upcomingOccurrences(rule: ScheduleShape, count: number): Date[] {
  const out: Date[] = [];
  let due = startOfDay(rule.nextDueDate);
  while (out.length < count && !isEnded({ ...rule, nextDueDate: due })) {
    out.push(due);
    due = nextOccurrenceAfter(rule.startDate, rule.frequency, due);
  }
  return out;
}

export const REMINDER_HOUR = 9;

/** When a reminder fires: 09:00 local, `daysBefore` days before the due day (FR-072). */
export function reminderTime(due: Date, daysBefore: number): Date {
  return new Date(due.getFullYear(), due.getMonth(), due.getDate() - daysBefore, REMINDER_HOUR, 0);
}
