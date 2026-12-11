import {
  applyContribution,
  canRemoveContribution,
  canWithdraw,
  completedAtFor,
  contributionDelta,
  isComplete,
  progressPercent,
  remainingMinor,
  savedAfterRemoval,
  sortGoals,
  type Contribution,
  type ContributionDirection,
  type Goal,
} from '../goals';

const NOW = new Date(2026, 11, 11);
const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g',
  name: 'Laptop',
  targetMinor: 10000,
  savedMinor: 0,
  targetDate: null,
  completedAt: null,
  ...over,
});

describe('contribution arithmetic (I-2)', () => {
  it('adds and subtracts by direction', () => {
    expect(contributionDelta('add', 500)).toBe(500);
    expect(contributionDelta('withdraw', 500)).toBe(-500);
    expect(applyContribution(1000, 'add', 500)).toBe(1500);
    expect(applyContribution(1000, 'withdraw', 1000)).toBe(0);
  });

  it('refuses to go below zero', () => {
    expect(() => applyContribution(400, 'withdraw', 500)).toThrow(RangeError);
  });

  it('caps a withdrawal at the saved amount', () => {
    expect(canWithdraw({ savedMinor: 500 }, 500)).toBe(true);
    expect(canWithdraw({ savedMinor: 500 }, 501)).toBe(false);
    expect(canWithdraw({ savedMinor: 500 }, 0)).toBe(false);
  });

  it('keeps savedMinor equal to the sum of contributions after adds, withdrawals and deletions', () => {
    const history: Contribution[] = [];
    let saved = 0;
    let n = 0;
    const add = (direction: ContributionDirection, amountMinor: number) => {
      saved = applyContribution(saved, direction, amountMinor);
      history.push({ id: String(n++), amountMinor, direction, date: NOW, note: '' });
    };
    const remove = (index: number) => {
      const [c] = history.splice(index, 1);
      expect(canRemoveContribution({ savedMinor: saved }, c)).toBe(true);
      saved = savedAfterRemoval(saved, c);
    };
    const sum = () =>
      history.reduce((t, c) => t + contributionDelta(c.direction, c.amountMinor), 0);

    add('add', 5000);
    add('add', 2550);
    add('withdraw', 1000);
    expect(saved).toBe(sum());
    remove(1); // the 2550 add
    expect(saved).toBe(sum());
    add('withdraw', 500);
    remove(2); // the 500 withdrawal
    remove(1); // the 1000 withdrawal
    expect(saved).toBe(sum());
    expect(saved).toBe(5000);
    remove(0);
    expect(saved).toBe(0);
    expect(sum()).toBe(0);
  });

  it('refuses to remove an add that was already partly withdrawn', () => {
    const c = { direction: 'add', amountMinor: 1000 } as const;
    expect(canRemoveContribution({ savedMinor: 300 }, c)).toBe(false);
    expect(canRemoveContribution({ savedMinor: 1000 }, c)).toBe(true);
  });

  it('lets a withdrawal be removed, which raises the saved amount', () => {
    const c = { direction: 'withdraw', amountMinor: 700 } as const;
    expect(canRemoveContribution({ savedMinor: 0 }, c)).toBe(true);
    expect(savedAfterRemoval(0, c)).toBe(700);
  });
});

describe('progress and completion (FR-062)', () => {
  it('rounds the percent down and caps it at 100', () => {
    expect(progressPercent(0, 10000)).toBe(0);
    expect(progressPercent(3333, 10000)).toBe(33);
    expect(progressPercent(9999, 10000)).toBe(99);
    expect(progressPercent(10000, 10000)).toBe(100);
    expect(progressPercent(25000, 10000)).toBe(100);
  });

  it('reports the amount remaining, never negative', () => {
    expect(remainingMinor(goal({ savedMinor: 2500 }))).toBe(7500);
    expect(remainingMinor(goal({ savedMinor: 12000 }))).toBe(0);
  });

  it('is complete exactly when the target is reached', () => {
    expect(isComplete(goal({ savedMinor: 9999 }))).toBe(false);
    expect(isComplete(goal({ savedMinor: 10000 }))).toBe(true);
  });

  it('sets, keeps and clears completedAt', () => {
    const earlier = new Date(2026, 0, 1);
    expect(completedAtFor(10000, 10000, null, NOW)).toBe(NOW);
    expect(completedAtFor(12000, 10000, earlier, NOW)).toBe(earlier);
    expect(completedAtFor(9999, 10000, earlier, NOW)).toBeNull();
  });

  it('completes or reopens when the target is edited', () => {
    expect(completedAtFor(5000, 5000, null, NOW)).toBe(NOW);
    expect(completedAtFor(5000, 9000, NOW, NOW)).toBeNull();
  });
});

describe('sortGoals', () => {
  it('puts open goals first, by target date then name, and completed goals last', () => {
    const sorted = sortGoals([
      goal({ id: 'done', name: 'A', completedAt: NOW }),
      goal({ id: 'late', name: 'B', targetDate: new Date(2027, 5, 1) }),
      goal({ id: 'none', name: 'C' }),
      goal({ id: 'soon', name: 'Z', targetDate: new Date(2027, 0, 1) }),
    ]);
    expect(sorted.map((g) => g.id)).toEqual(['soon', 'late', 'none', 'done']);
  });
});
