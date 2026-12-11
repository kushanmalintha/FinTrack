import type { Category } from './categories';
import { addMinor } from './money';
import { shiftPeriod, type BudgetPeriod } from './periods';
import { periodTotals, spentByCategory, type Transaction } from './transactions';
import type { CategoryColorKey } from '@/theme/tokens';

/**
 * Report figures (FR-080, FR-081). Every number is built from `periodTotals` and
 * `spentByCategory`, the same functions the home screen and budgets use, so the screens cannot
 * disagree. Expenses are net of refunds (D-025). Transfers, adjustments and loans never count.
 */

type ReportTx = Pick<Transaction, 'type' | 'amountMinor' | 'categoryId' | 'date'>;

export type CategoryRow = {
  /** Null for the grouped "Other" slice. */
  categoryId: string | null;
  name: string;
  color: CategoryColorKey;
  icon: string;
  spentMinor: number;
  /** Whole percent of the chart total. Rows add up to exactly 100. */
  percent: number;
  archived: boolean;
};

export type CategorySpending = {
  /** Categories with net spending above zero, largest first. */
  rows: CategoryRow[];
  /** Net spending the chart is drawn from: the sum of `rows`. */
  chartTotalMinor: number;
  /**
   * Refunds that exceed the spending of their category (zero or negative). The chart leaves them
   * out; `rows` plus this equals `totalMinor`.
   */
  excessRefundsMinor: number;
  /** All spending for the period, equal to `periodTotals(...).expenseMinor`. */
  totalMinor: number;
};

/** Whole percents of `values` that add up to exactly 100 (largest remainder method). */
export function percentages(values: readonly number[]): number[] {
  const total = values.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v * 100) / total);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((sum, v) => sum + v, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] += 1;
    left -= 1;
  }
  return floors;
}

/** Spending per expense category for one budget period (FR-080). */
export function categorySpending(
  transactions: readonly ReportTx[],
  categories: readonly Category[],
): CategorySpending {
  const net = spentByCategory(transactions);
  const found: Omit<CategoryRow, 'percent'>[] = [];
  let excessRefundsMinor = 0;
  for (const [categoryId, spentMinor] of Object.entries(net)) {
    if (spentMinor < 0) excessRefundsMinor = addMinor(excessRefundsMinor, spentMinor);
    if (spentMinor <= 0) continue;
    const category = categories.find((c) => c.id === categoryId);
    found.push({
      categoryId,
      name: category?.name ?? 'Unknown category',
      color: category?.color ?? 'gray',
      icon: category?.icon ?? '',
      spentMinor,
      archived: category?.archived ?? false,
    });
  }
  found.sort((a, b) => b.spentMinor - a.spentMinor || a.name.localeCompare(b.name));
  const percents = percentages(found.map((r) => r.spentMinor));
  const rows = found.map((r, i) => ({ ...r, percent: percents[i] }));
  const chartTotalMinor = rows.reduce((sum, r) => addMinor(sum, r.spentMinor), 0);
  return {
    rows,
    chartTotalMinor,
    excessRefundsMinor,
    totalMinor: periodTotals(transactions).expenseMinor,
  };
}

export const MAX_SLICES = 6;

/** The donut slices: the largest categories, then everything else as one "Other" slice. */
export function chartSlices(rows: readonly CategoryRow[], maxSlices = MAX_SLICES): CategoryRow[] {
  if (rows.length <= maxSlices) return [...rows];
  const head = rows.slice(0, maxSlices - 1);
  const rest = rows.slice(maxSlices - 1);
  return [
    ...head,
    {
      categoryId: null,
      name: 'Other',
      color: 'gray',
      icon: '',
      spentMinor: rest.reduce((sum, r) => addMinor(sum, r.spentMinor), 0),
      percent: rest.reduce((sum, r) => sum + r.percent, 0),
      archived: false,
    },
  ];
}

/** The `count` periods ending at `selected`, oldest first (FR-081, FR-082). */
export function trendPeriods(selected: BudgetPeriod, startDay: number, count = 6): BudgetPeriod[] {
  const periods: BudgetPeriod[] = [];
  for (let n = -(count - 1); n <= 0; n += 1) periods.push(shiftPeriod(selected, n, startDay));
  return periods;
}

export type TrendPoint = {
  periodKey: string;
  /** Short axis label such as "Dec", or "Jan 27" where the year changes. */
  label: string;
  incomeMinor: number;
  expenseMinor: number;
};

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "Dec" for the period whose key is `2026-12`, with the year when asked. */
export function shortPeriodLabel(periodKey: string, withYear: boolean): string {
  const [year, month] = periodKey.split('-');
  const name = SHORT_MONTHS[Number(month) - 1];
  return withYear ? `${name} ${year.slice(2)}` : name;
}

/** Income and net expenses for each period (FR-081), from the transactions of all of them. */
export function trendFor(
  transactions: readonly ReportTx[],
  periods: readonly BudgetPeriod[],
): TrendPoint[] {
  const years = new Set(periods.map((p) => p.periodKey.slice(0, 4)));
  return periods.map((period, index) => {
    const start = period.start.getTime();
    const end = period.endExclusive.getTime();
    const inPeriod = transactions.filter((tx) => {
      const t = tx.date.getTime();
      return t >= start && t < end;
    });
    const totals = periodTotals(inPeriod);
    const month = period.periodKey.slice(5);
    const withYear = years.size > 1 && (index === 0 || month === '01');
    return {
      periodKey: period.periodKey,
      label: shortPeriodLabel(period.periodKey, withYear),
      incomeMinor: totals.incomeMinor,
      expenseMinor: totals.expenseMinor,
    };
  });
}

/** The range that covers every period, for one query. */
export function trendRange(periods: readonly BudgetPeriod[]): { start: Date; endExclusive: Date } {
  return { start: periods[0].start, endExclusive: periods[periods.length - 1].endExclusive };
}
