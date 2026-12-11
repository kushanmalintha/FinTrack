import type { ValidationResult } from './auth-schemas';
import { parseAmountToMinor, subtractMinor } from './money';
import type { BudgetPeriod } from './periods';
import type { TransactionType } from './transactions';

/** Alert thresholds in percent of the limit (FR-053). Fixed: the budget document has no field. */
export const ALERT_THRESHOLDS = [80, 100] as const;
export type AlertThreshold = (typeof ALERT_THRESHOLDS)[number];

/** The id of the overall budget document. A category budget uses its category id. */
export const OVERALL_BUDGET_ID = 'overall';

export type LastAlert = { periodKey: string; threshold: number };

export type Budget = {
  /** The category id, or `overall` (one budget per category, enforced by the id). */
  id: string;
  categoryId: string | null;
  limitMinor: number;
  lastAlert: LastAlert | null;
};

export function budgetId(categoryId: string | null): string {
  return categoryId ?? OVERALL_BUDGET_ID;
}

export type BudgetProgress = {
  spentMinor: number;
  limitMinor: number;
  /** Negative when overspent. */
  remainingMinor: number;
  /** Whole percent of the limit used, rounded down. Above 100 when overspent. */
  percentUsed: number;
  over: boolean;
};

/** Spent, limit, remaining and percent used for one budget (FR-051). */
export function budgetProgress(limitMinor: number, spentMinor: number): BudgetProgress {
  const spent = Math.max(0, spentMinor);
  return {
    spentMinor,
    limitMinor,
    remainingMinor: subtractMinor(limitMinor, spentMinor),
    // Integer arithmetic only: spent / limit as a whole percent (NFR-003).
    percentUsed: limitMinor > 0 ? Math.floor((spent * 100) / limitMinor) : 0,
    over: spentMinor > limitMinor,
  };
}

/**
 * The alert to show after a save, or null (FR-052, FR-053). It is the highest threshold that
 * spending has reached and that has not already been alerted in this budget period. Only one
 * alert fires per save, so crossing 80 and 100 together shows the 100 alert. `lastAlert` from
 * another period is ignored, which resets the alerts for a new period.
 */
export function alertToFire(
  percentUsed: number,
  lastAlert: LastAlert | null,
  periodKey: string,
): AlertThreshold | null {
  const alerted = lastAlert && lastAlert.periodKey === periodKey ? lastAlert.threshold : 0;
  let fire: AlertThreshold | null = null;
  for (const threshold of ALERT_THRESHOLDS) {
    if (percentUsed >= threshold && threshold > alerted) fire = threshold;
  }
  return fire;
}

/** Only an expense dated in the current budget period can raise an alert (D-001, FR-052). */
export function shouldEvaluateAlerts(
  type: TransactionType,
  date: Date,
  period: Pick<BudgetPeriod, 'start' | 'endExclusive'>,
): boolean {
  return type === 'expense' && date >= period.start && date < period.endExclusive;
}

export function alertMessage(
  threshold: AlertThreshold,
  categoryName: string | null,
): { title: string; body: string } {
  const what = categoryName ? `${categoryName} budget` : 'overall budget';
  return threshold >= 100
    ? { title: 'Budget reached', body: `You have used 100% of your ${what}.` }
    : { title: 'Budget warning', body: `You have used ${threshold}% of your ${what}.` };
}

export type BudgetFormInput = { categoryId: string | null; limit: string };
export type BudgetFormData = { categoryId: string | null; limitMinor: number };

/** Validates the budget form. `categoryId` is null for the overall budget (FR-050, FR-054). */
export function validateBudgetForm(
  input: BudgetFormInput,
  currencyCode: string,
  options: { overall: boolean },
): ValidationResult<BudgetFormData> {
  const errors: Partial<Record<string, string>> = {};
  if (!options.overall && !input.categoryId) errors.categoryId = 'Choose a category';
  const limitMinor = parseAmountToMinor(input.limit, currencyCode);
  if (limitMinor === null || limitMinor <= 0) {
    errors.limit = 'Enter a limit greater than zero, for example 300.00';
  }
  if (Object.keys(errors).length > 0 || limitMinor === null) return { ok: false, errors };
  return {
    ok: true,
    data: { categoryId: options.overall ? null : input.categoryId, limitMinor },
  };
}
