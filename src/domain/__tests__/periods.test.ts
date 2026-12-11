import { currentPeriod, isValidStartDay, periodFor, periodLabel, shiftPeriod } from '../periods';

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);

describe('periodFor, start day 1', () => {
  it('is the calendar month', () => {
    const p = periodFor(d(2027, 2, 14), 1);
    expect(p.start).toEqual(d(2027, 2, 1));
    expect(p.endExclusive).toEqual(d(2027, 3, 1));
    expect(p.periodKey).toBe('2027-02');
  });

  it('handles the last and first instants of a month', () => {
    expect(periodFor(d(2027, 2, 28, 23, 59), 1).periodKey).toBe('2027-02');
    expect(periodFor(d(2027, 3, 1, 0, 0), 1).periodKey).toBe('2027-03');
  });

  it('handles a leap February', () => {
    const p = periodFor(d(2028, 2, 29), 1);
    expect(p.endExclusive).toEqual(d(2028, 3, 1));
    expect(p.periodKey).toBe('2028-02');
  });
});

describe('periodFor, start day 25', () => {
  it('puts the 24th and the 25th in different periods', () => {
    const before = periodFor(d(2027, 1, 24, 23, 59), 25);
    const on = periodFor(d(2027, 1, 25, 0, 0), 25);
    expect(before.periodKey).toBe('2027-01');
    expect(before.start).toEqual(d(2026, 12, 25));
    expect(before.endExclusive).toEqual(d(2027, 1, 25));
    expect(on.periodKey).toBe('2027-02');
    expect(on.start).toEqual(d(2027, 1, 25));
    expect(on.endExclusive).toEqual(d(2027, 2, 25));
  });

  it('names 25 Jan to 24 Feb as February (D-018)', () => {
    expect(periodFor(d(2027, 2, 10), 25).periodKey).toBe('2027-02');
    expect(periodFor(d(2027, 2, 24), 25).periodKey).toBe('2027-02');
  });

  it('rolls over the year', () => {
    const p = periodFor(d(2026, 12, 30), 25);
    expect(p.start).toEqual(d(2026, 12, 25));
    expect(p.endExclusive).toEqual(d(2027, 1, 25));
    expect(p.periodKey).toBe('2027-01');
    const early = periodFor(d(2027, 1, 3), 25);
    expect(early.start).toEqual(d(2026, 12, 25));
    expect(early.periodKey).toBe('2027-01');
  });

  it('copes with February and leap years', () => {
    const p = periodFor(d(2028, 2, 26), 25);
    expect(p.start).toEqual(d(2028, 2, 25));
    expect(p.endExclusive).toEqual(d(2028, 3, 25));
    expect(p.periodKey).toBe('2028-03');
  });
});

describe('periodFor, start day 28', () => {
  it('works in every month length', () => {
    expect(periodFor(d(2027, 2, 28), 28).periodKey).toBe('2027-03');
    expect(periodFor(d(2027, 2, 27), 28).periodKey).toBe('2027-02');
    expect(periodFor(d(2027, 1, 31), 28).endExclusive).toEqual(d(2027, 2, 28));
  });
});

it('every date belongs to exactly one period, and periods are contiguous', () => {
  for (const startDay of [1, 10, 25, 28]) {
    let prev: ReturnType<typeof periodFor> | null = null;
    for (let i = 0; i < 400; i++) {
      const date = new Date(2027, 0, 1 + i);
      const p = periodFor(date, startDay);
      expect(date >= p.start && date < p.endExclusive).toBe(true);
      if (prev && p.start.getTime() !== prev.start.getTime()) {
        expect(p.start.getTime()).toBe(prev.endExclusive.getTime());
      }
      prev = p;
    }
  }
});

describe('shiftPeriod and labels', () => {
  it('moves by whole periods', () => {
    const p = periodFor(d(2027, 1, 30), 25);
    expect(shiftPeriod(p, -1, 25).periodKey).toBe('2027-01');
    expect(shiftPeriod(p, 1, 25).periodKey).toBe('2027-03');
    expect(shiftPeriod(shiftPeriod(p, 5, 25), -5, 25).start).toEqual(p.start);
  });

  it('labels by the month in which the period ends', () => {
    expect(periodLabel(periodFor(d(2027, 1, 30), 25))).toBe('February 2027');
  });

  it('currentPeriod uses the given clock', () => {
    expect(currentPeriod(d(2027, 5, 5), 1).periodKey).toBe('2027-05');
  });

  it('validates start days', () => {
    expect(isValidStartDay(1)).toBe(true);
    expect(isValidStartDay(28)).toBe(true);
    expect(isValidStartDay(0)).toBe(false);
    expect(isValidStartDay(29)).toBe(false);
    expect(isValidStartDay(2.5)).toBe(false);
    expect(() => periodFor(d(2027, 1, 1), 29)).toThrow(RangeError);
  });
});
