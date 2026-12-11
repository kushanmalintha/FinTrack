import { getPeriodSpent, recordAlert } from '@/data/budgets';
import type { Budget } from '@/domain/budgets';

import { evaluateBudgetAlerts } from '../alerts';

jest.mock('@/data/budgets', () => ({
  getPeriodSpent: jest.fn(),
  recordAlert: jest.fn(),
}));

const spent = getPeriodSpent as jest.Mock;
const record = recordAlert as jest.Mock;

const now = new Date(2026, 11, 15);
const expense = { type: 'expense' as const, categoryId: 'food', date: new Date(2026, 11, 14) };
const food: Budget = { id: 'food', categoryId: 'food', limitMinor: 10000, lastAlert: null };
const overall: Budget = { id: 'overall', categoryId: null, limitMinor: 50000, lastAlert: null };
const name = (id: string) => (id === 'food' ? 'Food' : null);

beforeEach(() => {
  spent.mockReset();
  record.mockReset();
  record.mockResolvedValue(true);
});

describe('evaluateBudgetAlerts (FR-052)', () => {
  it('alerts at 80 percent of a category budget', async () => {
    spent.mockResolvedValue(8000);
    const notices = await evaluateBudgetAlerts('u', expense, [food], 1, name, now);
    expect(notices).toEqual([
      { title: 'Budget warning', body: 'You have used 80% of your Food budget.' },
    ]);
    expect(record).toHaveBeenCalledWith('u', 'food', '2026-12', 80);
  });

  it('alerts at 100 percent after 80 was already shown, and not again', async () => {
    spent.mockResolvedValue(10500);
    const after80 = { ...food, lastAlert: { periodKey: '2026-12', threshold: 80 } };
    const first = await evaluateBudgetAlerts('u', expense, [after80], 1, name, now);
    expect(first[0].title).toBe('Budget reached');
    const after100 = { ...food, lastAlert: { periodKey: '2026-12', threshold: 100 } };
    expect(await evaluateBudgetAlerts('u', expense, [after100], 1, name, now)).toEqual([]);
  });

  it('shows nothing below 80 percent or when the alert was already recorded elsewhere', async () => {
    spent.mockResolvedValue(7900);
    expect(await evaluateBudgetAlerts('u', expense, [food], 1, name, now)).toEqual([]);
    spent.mockResolvedValue(9000);
    record.mockResolvedValue(false);
    expect(await evaluateBudgetAlerts('u', expense, [food], 1, name, now)).toEqual([]);
  });

  it('also checks the overall budget, and only budgets of the saved category', async () => {
    spent.mockResolvedValue(45000);
    const other: Budget = { id: 'fuel', categoryId: 'fuel', limitMinor: 100, lastAlert: null };
    const notices = await evaluateBudgetAlerts('u', expense, [other, overall], 1, name, now);
    expect(notices).toEqual([
      { title: 'Budget warning', body: 'You have used 80% of your overall budget.' },
    ]);
    expect(spent).toHaveBeenCalledTimes(1);
  });

  it('ignores income, refunds and expenses outside the current period', async () => {
    spent.mockResolvedValue(99999);
    for (const saved of [
      { ...expense, type: 'income' as const },
      { ...expense, type: 'refund' as const },
      { ...expense, date: new Date(2026, 10, 20) },
      { ...expense, date: null },
    ]) {
      expect(await evaluateBudgetAlerts('u', saved, [food], 1, name, now)).toEqual([]);
    }
    expect(spent).not.toHaveBeenCalled();
  });

  it('never throws when a read fails', async () => {
    spent.mockRejectedValue(new Error('offline'));
    await expect(evaluateBudgetAlerts('u', expense, [food], 1, name, now)).resolves.toEqual([]);
  });
});
