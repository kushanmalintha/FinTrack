import { formatMinor } from '@/domain/money';
import { dueKey, reminderTime, upcomingOccurrences } from '@/domain/recurrence';
import { ruleStatus, type RecurringRule } from '@/domain/recurring';

import { cancelScheduledWithPrefix, scheduleLocalNotificationAt } from '../budgets/notifications';

export const REMINDER_PREFIX = 'recurring-';
/** How many upcoming occurrences get a reminder, since the app may not open before the next. */
export const REMINDERS_PER_RULE = 2;

export type PlannedReminder = { id: string; when: Date; title: string; body: string };

function dueText(daysBefore: number): string {
  if (daysBefore === 0) return 'today';
  if (daysBefore === 1) return 'tomorrow';
  return `in ${daysBefore} days`;
}

/**
 * The reminders to schedule (FR-072): for each active rule that has one, the next occurrences at
 * 09:00 local, the chosen days before. Times that have already passed are left out.
 */
export function planReminders(
  rules: readonly RecurringRule[],
  now: Date,
  currency: string,
  categoryName: (id: string) => string | null,
): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  for (const rule of rules) {
    if (ruleStatus(rule) !== 'active' || rule.reminderDaysBefore === null) continue;
    // Look one occurrence further ahead, so a reminder time that has already passed does not
    // use up one of the rule's slots.
    let count = 0;
    for (const due of upcomingOccurrences(rule, REMINDERS_PER_RULE + 1)) {
      const when = reminderTime(due, rule.reminderDaysBefore);
      if (when.getTime() <= now.getTime() || count >= REMINDERS_PER_RULE) continue;
      count += 1;
      const name = categoryName(rule.categoryId) ?? (rule.type === 'expense' ? 'Bill' : 'Income');
      planned.push({
        id: `${REMINDER_PREFIX}${rule.id}-${dueKey(due)}`,
        when,
        title: rule.type === 'expense' ? 'Upcoming bill' : 'Upcoming income',
        body: `${name} · ${formatMinor(rule.amountMinor, currency)} due ${dueText(rule.reminderDaysBefore)}`,
      });
    }
  }
  return planned.sort((a, b) => a.when.getTime() - b.when.getTime());
}

/**
 * Replaces every scheduled reminder with the current plan. Call it after catch-up and after any
 * rule is saved, paused or deleted. Does nothing without permission and never throws.
 */
export async function syncReminders(
  rules: readonly RecurringRule[],
  currency: string,
  categoryName: (id: string) => string | null,
  now: Date = new Date(),
): Promise<void> {
  await cancelScheduledWithPrefix(REMINDER_PREFIX);
  for (const r of planReminders(rules, now, currency, categoryName)) {
    await scheduleLocalNotificationAt(r.id, r.title, r.body, r.when);
  }
}
