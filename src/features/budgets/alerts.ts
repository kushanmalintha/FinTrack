import { getPeriodSpent, recordAlert } from '@/data/budgets';
import {
  alertMessage,
  alertToFire,
  budgetId,
  budgetProgress,
  shouldEvaluateAlerts,
  type Budget,
} from '@/domain/budgets';
import { currentPeriod } from '@/domain/periods';
import type { TransactionType } from '@/domain/transactions';

export type SavedTransaction = {
  type: TransactionType;
  categoryId: string | null;
  date: Date | null;
};

export type Notice = { title: string; body: string };

/**
 * Checks the budgets a saved expense belongs to (its category and the overall budget) and
 * returns the alerts to show (FR-052, FR-053). Nothing runs while the app is closed (D-001), so
 * this is called right after a save. Each alert is recorded first, so it fires once per
 * threshold per budget period. Never throws: a failed check must not fail the save.
 */
export async function evaluateBudgetAlerts(
  uid: string,
  saved: SavedTransaction,
  budgets: readonly Budget[],
  startDay: number,
  categoryName: (id: string) => string | null,
  now: Date = new Date(),
): Promise<Notice[]> {
  const period = currentPeriod(now, startDay);
  if (!saved.date || !shouldEvaluateAlerts(saved.type, saved.date, period)) return [];

  const ids = [saved.categoryId ? budgetId(saved.categoryId) : null, budgetId(null)];
  const targets = budgets.filter((b) => ids.includes(b.id));
  const notices: Notice[] = [];
  for (const budget of targets) {
    try {
      const spent = await getPeriodSpent(uid, budget.categoryId, period);
      const { percentUsed } = budgetProgress(budget.limitMinor, spent);
      const threshold = alertToFire(percentUsed, budget.lastAlert, period.periodKey);
      if (threshold === null) continue;
      if (!(await recordAlert(uid, budget.id, period.periodKey, threshold))) continue;
      notices.push(
        alertMessage(threshold, budget.categoryId ? categoryName(budget.categoryId) : null),
      );
    } catch (error) {
      // Skip this budget; the next save evaluates again. Say so in development, because a
      // silent failure looks exactly like "no alert was due".
      if (__DEV__) console.warn('Budget alert check failed', budget.id, error);
    }
  }
  return notices;
}
