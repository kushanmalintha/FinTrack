import { planReminders, REMINDER_PREFIX, syncReminders } from '../reminders';
import type { RecurringRule } from '@/domain/recurring';

const mockSchedule = jest.fn();
const mockCancel = jest.fn();
jest.mock('../../budgets/notifications', () => ({
  scheduleLocalNotificationAt: (...args: unknown[]) => mockSchedule(...args),
  cancelScheduledWithPrefix: (...args: unknown[]) => mockCancel(...args),
}));

const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1',
  type: 'expense',
  amountMinor: 120000,
  accountId: 'a1',
  categoryId: 'c1',
  frequency: 'monthly',
  startDate: new Date(2026, 0, 31),
  endDate: null,
  nextDueDate: new Date(2026, 11, 31),
  reminderDaysBefore: 1,
  active: true,
  ...over,
});
const name = (id: string) => (id === 'c1' ? 'Rent' : null);
const NOW = new Date(2026, 11, 11, 12, 0);

describe('planReminders (FR-072)', () => {
  it('plans the next two occurrences at 09:00, one day before', () => {
    const plan = planReminders([rule()], NOW, 'USD', name);
    expect(plan.map((p) => p.id)).toEqual([
      `${REMINDER_PREFIX}r1-2026-12-31`,
      `${REMINDER_PREFIX}r1-2027-01-31`,
    ]);
    expect(plan[0].when).toEqual(new Date(2026, 11, 30, 9, 0));
    expect(plan[1].when).toEqual(new Date(2027, 0, 30, 9, 0));
    expect(plan[0].title).toBe('Upcoming bill');
    expect(plan[0].body).toContain('Rent');
    expect(plan[0].body).toContain('due tomorrow');
  });

  it('words the due day and several days ahead', () => {
    expect(planReminders([rule({ reminderDaysBefore: 0 })], NOW, 'USD', name)[0].body).toContain(
      'due today',
    );
    expect(planReminders([rule({ reminderDaysBefore: 3 })], NOW, 'USD', name)[0].body).toContain(
      'due in 3 days',
    );
  });

  it('leaves out reminders whose time has passed', () => {
    // Due tomorrow with a one-day reminder: 09:00 today is already past at noon.
    const weekly = rule({
      frequency: 'weekly',
      startDate: new Date(2026, 11, 12),
      nextDueDate: new Date(2026, 11, 12),
    });
    const plan = planReminders([weekly], NOW, 'USD', name);
    expect(plan.map((p) => p.id)).toEqual([
      `${REMINDER_PREFIX}r1-2026-12-19`,
      `${REMINDER_PREFIX}r1-2026-12-26`,
    ]);
    expect(plan.every((p) => p.when.getTime() > NOW.getTime())).toBe(true);
  });

  it('skips paused rules, ended rules and rules with the reminder off', () => {
    expect(planReminders([rule({ active: false })], NOW, 'USD', name)).toEqual([]);
    expect(planReminders([rule({ endDate: new Date(2026, 5, 1) })], NOW, 'USD', name)).toEqual([]);
    expect(planReminders([rule({ reminderDaysBefore: null })], NOW, 'USD', name)).toEqual([]);
  });

  it('stops at the end date', () => {
    const plan = planReminders([rule({ endDate: new Date(2026, 11, 31) })], NOW, 'USD', name);
    expect(plan).toHaveLength(1);
  });

  it('words an income differently', () => {
    expect(planReminders([rule({ type: 'income' })], NOW, 'USD', name)[0].title).toBe(
      'Upcoming income',
    );
  });
});

describe('syncReminders', () => {
  beforeEach(() => jest.clearAllMocks());

  it('cancels the old reminders, then schedules the plan', async () => {
    await syncReminders([rule()], 'USD', name, NOW);
    expect(mockCancel).toHaveBeenCalledWith(REMINDER_PREFIX);
    expect(mockSchedule).toHaveBeenCalledTimes(2);
    expect(mockCancel.mock.invocationCallOrder[0]).toBeLessThan(
      mockSchedule.mock.invocationCallOrder[0],
    );
  });

  it('only cancels when there is nothing to schedule', async () => {
    await syncReminders([rule({ reminderDaysBefore: null })], 'USD', name, NOW);
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockSchedule).not.toHaveBeenCalled();
  });
});
