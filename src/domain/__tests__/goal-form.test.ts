import { validateContributionForm, validateGoalForm } from '../goal-form';

const NOW = new Date(2026, 11, 11, 15, 0);

describe('validateGoalForm', () => {
  const ok = { name: ' Laptop ', target: '1500.00', targetDate: null };

  it('trims the name and converts the target to minor units', () => {
    const result = validateGoalForm(ok, 'USD', NOW);
    expect(result).toEqual({
      ok: true,
      data: { name: 'Laptop', targetMinor: 150000, targetDate: null },
    });
  });

  it('rejects an empty or long name and a bad target', () => {
    const result = validateGoalForm({ name: ' ', target: '0', targetDate: null }, 'USD', NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['name', 'target']);
    expect(validateGoalForm({ ...ok, name: 'x'.repeat(61) }, 'USD', NOW).ok).toBe(false);
    expect(validateGoalForm({ ...ok, target: 'abc' }, 'USD', NOW).ok).toBe(false);
  });

  it('allows today as the target date but not a past day', () => {
    expect(
      validateGoalForm({ ...ok, targetDate: new Date(2026, 11, 11, 0, 0) }, 'USD', NOW).ok,
    ).toBe(true);
    const past = validateGoalForm({ ...ok, targetDate: new Date(2026, 11, 10) }, 'USD', NOW);
    expect(past.ok).toBe(false);
  });
});

describe('validateContributionForm', () => {
  const base = { direction: 'add' as const, amount: '25.50', date: NOW, note: ' gift ' };

  it('accepts an add and trims the note', () => {
    expect(validateContributionForm(base, 'USD', 0)).toEqual({
      ok: true,
      data: { direction: 'add', amountMinor: 2550, date: NOW, note: 'gift' },
    });
  });

  it('rejects zero, negative and unparsable amounts', () => {
    for (const amount of ['0', '-5', '', 'x']) {
      expect(validateContributionForm({ ...base, amount }, 'USD', 0).ok).toBe(false);
    }
  });

  it('caps a withdrawal at the saved amount', () => {
    const withdraw = { ...base, direction: 'withdraw' as const };
    expect(validateContributionForm({ ...withdraw, amount: '25.50' }, 'USD', 2550).ok).toBe(true);
    const over = validateContributionForm({ ...withdraw, amount: '25.51' }, 'USD', 2550);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.errors.amount).toMatch(/at most/i);
  });

  it('does not cap an add by the saved amount', () => {
    expect(validateContributionForm(base, 'USD', 0).ok).toBe(true);
  });

  it('requires a date', () => {
    expect(validateContributionForm({ ...base, date: null }, 'USD', 0).ok).toBe(false);
  });
});
