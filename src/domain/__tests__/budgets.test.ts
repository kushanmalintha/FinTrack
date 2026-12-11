import {
  alertToFire,
  budgetId,
  budgetProgress,
  shouldEvaluateAlerts,
  validateBudgetForm,
} from '../budgets';
import { currentPeriod, periodFor } from '../periods';
import { periodTotals, spentByCategory } from '../transactions';

describe('budgetProgress (FR-051)', () => {
  it('shows spent, remaining and whole percent used', () => {
    expect(budgetProgress(30000, 12500)).toEqual({
      spentMinor: 12500,
      limitMinor: 30000,
      remainingMinor: 17500,
      percentUsed: 41,
      over: false,
    });
  });

  it('rounds the percent down, so 79.99 percent is not 80', () => {
    expect(budgetProgress(10000, 7999).percentUsed).toBe(79);
    expect(budgetProgress(10000, 8000).percentUsed).toBe(80);
  });

  it('handles zero spending and overspending', () => {
    expect(budgetProgress(10000, 0).percentUsed).toBe(0);
    const over = budgetProgress(10000, 12500);
    expect(over).toMatchObject({ remainingMinor: -2500, percentUsed: 125, over: true });
  });

  it('treats negative net spending (refunds above expenses) as zero percent', () => {
    expect(budgetProgress(10000, -500).percentUsed).toBe(0);
  });

  it('follows spent net of refunds', () => {
    const rows = [
      { type: 'expense' as const, amountMinor: 9000, categoryId: 'food' },
      { type: 'refund' as const, amountMinor: 2000, categoryId: 'food' },
    ];
    expect(budgetProgress(10000, spentByCategory(rows).food).percentUsed).toBe(70);
    expect(periodTotals(rows).expenseMinor).toBe(7000);
  });
});

describe('alertToFire (FR-052, FR-053)', () => {
  const key = '2026-12';

  it('fires nothing below 80 percent', () => {
    expect(alertToFire(79, null, key)).toBeNull();
    expect(alertToFire(0, null, key)).toBeNull();
  });

  it('fires 80 on crossing 80 and 100 on crossing 100', () => {
    expect(alertToFire(80, null, key)).toBe(80);
    expect(alertToFire(95, null, key)).toBe(80);
    expect(alertToFire(100, { periodKey: key, threshold: 80 }, key)).toBe(100);
  });

  it('does not repeat on later saves in the same period', () => {
    expect(alertToFire(85, { periodKey: key, threshold: 80 }, key)).toBeNull();
    expect(alertToFire(130, { periodKey: key, threshold: 100 }, key)).toBeNull();
  });

  it('fires only the 100 alert when one save crosses both thresholds', () => {
    expect(alertToFire(120, null, key)).toBe(100);
  });

  it('does not repeat after a refund drops spending and it rises again', () => {
    const last = { periodKey: key, threshold: 100 };
    expect(alertToFire(60, last, key)).toBeNull();
    expect(alertToFire(105, last, key)).toBeNull();
  });

  it('starts again in a new period', () => {
    expect(alertToFire(85, { periodKey: '2026-11', threshold: 100 }, key)).toBe(80);
  });

  it('may repeat once when a start-day change moves the period key mid-period', () => {
    const date = new Date(2026, 11, 28);
    const before = periodFor(date, 1).periodKey;
    const after = periodFor(date, 25).periodKey;
    expect(before).not.toBe(after);
    expect(alertToFire(90, { periodKey: before, threshold: 80 }, after)).toBe(80);
  });
});

describe('shouldEvaluateAlerts (D-001)', () => {
  const period = currentPeriod(new Date(2026, 11, 15), 1);

  it('evaluates an expense in the current period only', () => {
    expect(shouldEvaluateAlerts('expense', new Date(2026, 11, 10), period)).toBe(true);
    expect(shouldEvaluateAlerts('expense', new Date(2026, 10, 30), period)).toBe(false);
    expect(shouldEvaluateAlerts('expense', new Date(2027, 0, 1), period)).toBe(false);
  });

  it('never evaluates other transaction types', () => {
    for (const type of ['income', 'transfer', 'refund', 'adjustment', 'loan'] as const) {
      expect(shouldEvaluateAlerts(type, new Date(2026, 11, 10), period)).toBe(false);
    }
  });
});

describe('budget ids and form (FR-050, FR-054)', () => {
  it('uses the category id, or overall', () => {
    expect(budgetId('food')).toBe('food');
    expect(budgetId(null)).toBe('overall');
  });

  it('needs a category and a positive limit for a category budget', () => {
    expect(validateBudgetForm({ categoryId: null, limit: '0' }, 'USD', { overall: false }).ok).toBe(
      false,
    );
    expect(
      validateBudgetForm({ categoryId: 'food', limit: '300' }, 'USD', { overall: false }),
    ).toEqual({ ok: true, data: { categoryId: 'food', limitMinor: 30000 } });
  });

  it('ignores the category for the overall budget', () => {
    expect(
      validateBudgetForm({ categoryId: 'food', limit: '1000' }, 'USD', { overall: true }),
    ).toEqual({ ok: true, data: { categoryId: null, limitMinor: 100000 } });
  });
});
