import {
  dueKey,
  firstOccurrenceOnOrAfter,
  isEnded,
  nextOccurrenceAfter,
  occurrenceAt,
  occurrencesDue,
  reminderTime,
  upcomingOccurrences,
  type Frequency,
} from '../recurrence';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const keys = (dates: Date[]) => dates.map(dueKey);

describe('weekly', () => {
  it('adds seven days each time, across month and year ends', () => {
    const start = d(2026, 12, 25);
    expect(keys([0, 1, 2, 3].map((n) => occurrenceAt(start, 'weekly', n)))).toEqual([
      '2026-12-25',
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
    ]);
  });
});

describe('monthly (FR-074)', () => {
  it('uses the last day of shorter months and does not drift', () => {
    const start = d(2026, 1, 31);
    expect(keys([0, 1, 2, 3, 4].map((n) => occurrenceAt(start, 'monthly', n)))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
  });

  it('uses 29 February in a leap year', () => {
    expect(dueKey(occurrenceAt(d(2027, 12, 31), 'monthly', 2))).toBe('2028-02-29');
    expect(dueKey(occurrenceAt(d(2028, 1, 30), 'monthly', 1))).toBe('2028-02-29');
  });

  it('rolls over the year', () => {
    expect(dueKey(occurrenceAt(d(2026, 11, 15), 'monthly', 3))).toBe('2027-02-15');
  });

  it('finds the next occurrence after a clamped day without drifting', () => {
    const start = d(2026, 1, 31);
    expect(dueKey(nextOccurrenceAfter(start, 'monthly', d(2026, 2, 28)))).toBe('2026-03-31');
    expect(dueKey(nextOccurrenceAfter(start, 'monthly', d(2026, 3, 31)))).toBe('2026-04-30');
  });
});

describe('yearly', () => {
  it('keeps the day and month', () => {
    expect(dueKey(occurrenceAt(d(2026, 6, 10), 'yearly', 2))).toBe('2028-06-10');
  });

  it('moves 29 February to 28 February in non-leap years and back in leap years', () => {
    const start = d(2024, 2, 29);
    expect(keys([0, 1, 2, 3, 4].map((n) => occurrenceAt(start, 'yearly', n)))).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });
});

describe('nextOccurrenceAfter and firstOccurrenceOnOrAfter', () => {
  it.each<[Frequency, Date, Date, string]>([
    ['weekly', d(2026, 1, 1), d(2026, 1, 1), '2026-01-08'],
    ['weekly', d(2026, 1, 1), d(2026, 1, 7), '2026-01-08'],
    ['weekly', d(2026, 1, 1), d(2025, 6, 1), '2026-01-01'],
    ['monthly', d(2026, 1, 15), d(2026, 1, 15), '2026-02-15'],
    ['monthly', d(2026, 1, 15), d(2026, 12, 14), '2026-12-15'],
    ['yearly', d(2026, 3, 1), d(2026, 3, 1), '2027-03-01'],
    ['yearly', d(2026, 3, 1), d(2030, 2, 28), '2030-03-01'],
  ])('%s from %s after %s is %s', (frequency, start, after, expected) => {
    expect(dueKey(nextOccurrenceAfter(start, frequency, after))).toBe(expected);
  });

  it('ignores the time of day', () => {
    const after = new Date(2026, 0, 8, 23, 59);
    expect(dueKey(nextOccurrenceAfter(d(2026, 1, 1), 'weekly', after))).toBe('2026-01-15');
  });

  it('on or after includes the day itself and moves a paused rule to the future (resume)', () => {
    const start = d(2026, 1, 31);
    expect(dueKey(firstOccurrenceOnOrAfter(start, 'monthly', d(2026, 3, 31)))).toBe('2026-03-31');
    expect(dueKey(firstOccurrenceOnOrAfter(start, 'monthly', d(2026, 4, 1)))).toBe('2026-04-30');
  });
});

describe('occurrencesDue (FR-071)', () => {
  const rule = (over = {}) => ({
    frequency: 'monthly' as Frequency,
    startDate: d(2026, 1, 31),
    endDate: null,
    nextDueDate: d(2026, 1, 31),
    ...over,
  });

  it('lists every missed occurrence up to and including today', () => {
    expect(keys(occurrencesDue(rule(), d(2026, 4, 30), 100))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('lists nothing when the next occurrence is in the future', () => {
    expect(occurrencesDue(rule({ nextDueDate: d(2026, 5, 31) }), d(2026, 4, 30), 100)).toEqual([]);
  });

  it('starts from nextDueDate, so occurrences already created are not listed again', () => {
    const due = occurrencesDue(rule({ nextDueDate: d(2026, 3, 31) }), d(2026, 4, 30), 100);
    expect(keys(due)).toEqual(['2026-03-31', '2026-04-30']);
  });

  it('stops at the end date', () => {
    const due = occurrencesDue(rule({ endDate: d(2026, 2, 28) }), d(2026, 12, 31), 100);
    expect(keys(due)).toEqual(['2026-01-31', '2026-02-28']);
  });

  it('respects the cap', () => {
    expect(occurrencesDue(rule(), d(2030, 1, 1), 3)).toHaveLength(3);
  });

  it('counts a weekly rule exactly', () => {
    const weekly = rule({
      frequency: 'weekly',
      startDate: d(2026, 1, 1),
      nextDueDate: d(2026, 1, 1),
    });
    expect(occurrencesDue(weekly, d(2026, 1, 29), 100)).toHaveLength(5);
  });
});

describe('end date', () => {
  it('is ended once the next occurrence passes the end date', () => {
    expect(isEnded({ endDate: d(2026, 2, 28), nextDueDate: d(2026, 3, 31) })).toBe(true);
    expect(isEnded({ endDate: d(2026, 2, 28), nextDueDate: d(2026, 2, 28) })).toBe(false);
    expect(isEnded({ endDate: null, nextDueDate: d(2099, 1, 1) })).toBe(false);
  });

  it('upcoming occurrences stop at the end date', () => {
    const rule = {
      frequency: 'weekly' as Frequency,
      startDate: d(2026, 1, 1),
      endDate: d(2026, 1, 10),
      nextDueDate: d(2026, 1, 1),
    };
    expect(keys(upcomingOccurrences(rule, 5))).toEqual(['2026-01-01', '2026-01-08']);
  });
});

describe('reminderTime (FR-072)', () => {
  it('is 09:00 local, the given number of days before', () => {
    const t = reminderTime(d(2026, 3, 1), 1);
    expect([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()]).toEqual([
      2026, 1, 28, 9, 0,
    ]);
  });

  it('0 days is the due day itself', () => {
    expect(dueKey(reminderTime(d(2026, 3, 1), 0))).toBe('2026-03-01');
  });
});
