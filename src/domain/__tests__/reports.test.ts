import type { Category } from '../categories';
import { currentPeriod, periodFor } from '../periods';
import {
  categorySpending,
  chartSlices,
  percentages,
  trendFor,
  trendPeriods,
  trendRange,
} from '../reports';
import { periodTotals, spentByCategory, type TransactionType } from '../transactions';

const cat = (id: string, name: string, over: Partial<Category> = {}): Category => ({
  id,
  name,
  kind: 'expense',
  icon: 'cart',
  color: 'blue',
  archived: false,
  isDefault: false,
  ...over,
});
const categories = [cat('food', 'Food'), cat('rent', 'Rent'), cat('fun', 'Fun')];

const tx = (
  type: TransactionType,
  amountMinor: number,
  categoryId: string | null = null,
  date = new Date(2026, 11, 10),
) => ({ type, amountMinor, categoryId, date });

describe('percentages', () => {
  it('adds up to exactly 100', () => {
    expect(percentages([1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([5000, 2500, 2500])).toEqual([50, 25, 25]);
  });

  it('is all zeros for nothing', () => {
    expect(percentages([0, 0])).toEqual([0, 0]);
    expect(percentages([])).toEqual([]);
  });
});

describe('categorySpending (FR-080)', () => {
  const list = [
    tx('expense', 30000, 'rent'),
    tx('expense', 10000, 'food'),
    tx('expense', 5000, 'food'),
    tx('refund', 2000, 'food'),
    tx('income', 99999, 'rent'),
    tx('transfer', 7000),
    tx('adjustment', 8000),
    tx('loan', 9000),
    tx('loanRepayment', 1000),
  ];

  it('nets refunds, ignores everything but expenses and refunds, and sorts largest first', () => {
    const result = categorySpending(list, categories);
    expect(result.rows.map((r) => [r.name, r.spentMinor])).toEqual([
      ['Rent', 30000],
      ['Food', 13000],
    ]);
    expect(result.totalMinor).toBe(43000);
    expect(result.rows.reduce((s, r) => s + r.percent, 0)).toBe(100);
  });

  it('agrees with spentByCategory and periodTotals, the home and budgets figures', () => {
    const result = categorySpending(list, categories);
    const net = spentByCategory(list);
    for (const row of result.rows) expect(row.spentMinor).toBe(net[row.categoryId as string]);
    expect(result.totalMinor).toBe(periodTotals(list).expenseMinor);
  });

  it('drops a fully refunded category from the chart but keeps the totals consistent', () => {
    const result = categorySpending(
      [tx('expense', 1000, 'fun'), tx('refund', 1000, 'fun'), tx('expense', 4000, 'food')],
      categories,
    );
    expect(result.rows.map((r) => r.categoryId)).toEqual(['food']);
    expect(result.totalMinor).toBe(4000);
  });

  it('keeps rows plus excess refunds equal to the total when a category is over-refunded', () => {
    const result = categorySpending(
      [tx('expense', 4000, 'food'), tx('refund', 1500, 'fun')],
      categories,
    );
    expect(result.rows.map((r) => r.categoryId)).toEqual(['food']);
    expect(result.excessRefundsMinor).toBe(-1500);
    expect(result.chartTotalMinor + result.excessRefundsMinor).toBe(result.totalMinor);
  });

  it('shows an unknown category as gray and keeps archived ones', () => {
    const result = categorySpending(
      [tx('expense', 100, 'gone'), tx('expense', 200, 'old')],
      [cat('old', 'Old', { archived: true })],
    );
    expect(result.rows.find((r) => r.categoryId === 'gone')).toMatchObject({
      name: 'Unknown category',
      color: 'gray',
    });
    expect(result.rows.find((r) => r.categoryId === 'old')?.archived).toBe(true);
  });

  it('is empty when nothing was spent', () => {
    expect(categorySpending([tx('income', 5000, 'rent')], categories)).toMatchObject({
      rows: [],
      totalMinor: 0,
      chartTotalMinor: 0,
    });
  });
});

describe('chartSlices', () => {
  const many = Array.from({ length: 8 }, (_, i) => cat(`c${i}`, `Cat ${i}`));
  const rows = categorySpending(
    many.map((c, i) => tx('expense', (8 - i) * 1000, c.id)),
    many,
  ).rows;

  it('keeps the largest and groups the rest as Other, without losing money', () => {
    const slices = chartSlices(rows);
    expect(slices).toHaveLength(6);
    expect(slices[5]).toMatchObject({ name: 'Other', categoryId: null, color: 'gray' });
    expect(slices.reduce((s, r) => s + r.spentMinor, 0)).toBe(
      rows.reduce((s, r) => s + r.spentMinor, 0),
    );
    expect(slices.reduce((s, r) => s + r.percent, 0)).toBe(100);
    expect(slices.slice(0, 5).map((r) => r.name)).toEqual(rows.slice(0, 5).map((r) => r.name));
  });

  it('does not group when there are few categories', () => {
    expect(chartSlices(rows.slice(0, 6))).toHaveLength(6);
    expect(chartSlices(rows.slice(0, 6)).some((s) => s.name === 'Other')).toBe(false);
    expect(chartSlices(rows.slice(0, 3))).toHaveLength(3);
  });
});

describe('trendPeriods (FR-081, FR-082)', () => {
  it.each([1, 25, 28])(
    'gives 6 periods oldest first ending at the selected one (start day %i)',
    (day) => {
      const selected = currentPeriod(new Date(2027, 1, 15), day);
      const periods = trendPeriods(selected, day);
      expect(periods).toHaveLength(6);
      expect(periods[5].periodKey).toBe(selected.periodKey);
      for (let i = 1; i < 6; i += 1) {
        expect(periods[i].start.getTime()).toBe(periods[i - 1].endExclusive.getTime());
      }
    },
  );

  it('crosses the year boundary', () => {
    const periods = trendPeriods(currentPeriod(new Date(2027, 1, 15), 1), 1);
    expect(periods.map((p) => p.periodKey)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  it('range covers all six periods', () => {
    const periods = trendPeriods(currentPeriod(new Date(2026, 11, 10), 25), 25);
    const range = trendRange(periods);
    expect(range.start).toEqual(periods[0].start);
    expect(range.endExclusive).toEqual(periods[5].endExclusive);
  });
});

describe('trendFor', () => {
  it('puts a transaction on the 24th and the 25th in different periods when the start day is 25', () => {
    const periods = trendPeriods(periodFor(new Date(2026, 11, 30), 25), 25);
    const points = trendFor(
      [
        tx('expense', 1000, 'food', new Date(2026, 11, 24, 23, 59)),
        tx('expense', 5000, 'food', new Date(2026, 11, 25, 0, 0)),
      ],
      periods,
    );
    const last = points[points.length - 1];
    const before = points[points.length - 2];
    expect(last.periodKey).toBe('2027-01');
    expect(last.expenseMinor).toBe(5000);
    expect(before.periodKey).toBe('2026-12');
    expect(before.expenseMinor).toBe(1000);
  });

  it('nets refunds into the period of the refund and counts income', () => {
    const periods = trendPeriods(periodFor(new Date(2026, 11, 10), 1), 1);
    const points = trendFor(
      [
        tx('income', 90000, 'rent', new Date(2026, 11, 1)),
        tx('expense', 20000, 'food', new Date(2026, 10, 20)),
        tx('refund', 5000, 'food', new Date(2026, 11, 3)),
        tx('expense', 8000, 'food', new Date(2026, 11, 4)),
        tx('transfer', 1234, null, new Date(2026, 11, 4)),
        tx('loan', 4321, null, new Date(2026, 11, 4)),
      ],
      periods,
    );
    expect(points[5]).toMatchObject({
      periodKey: '2026-12',
      incomeMinor: 90000,
      expenseMinor: 3000,
    });
    expect(points[4]).toMatchObject({ periodKey: '2026-11', incomeMinor: 0, expenseMinor: 20000 });
  });

  it('gives zeros for empty periods and each period equals periodTotals of its transactions', () => {
    const periods = trendPeriods(periodFor(new Date(2026, 11, 10), 1), 1);
    const list = [
      tx('expense', 700, 'food', new Date(2026, 9, 5)),
      tx('income', 900, 'rent', new Date(2026, 9, 6)),
    ];
    const points = trendFor(list, periods);
    expect(points[0]).toMatchObject({ incomeMinor: 0, expenseMinor: 0 });
    const october = points.find((p) => p.periodKey === '2026-10');
    expect(october).toMatchObject(
      (({ incomeMinor, expenseMinor }) => ({ incomeMinor, expenseMinor }))(periodTotals(list)),
    );
  });

  it('adds the year to the first label and to January when the range crosses a year', () => {
    const points = trendFor([], trendPeriods(periodFor(new Date(2027, 1, 10), 1), 1));
    expect(points.map((p) => p.label)).toEqual(['Sep 26', 'Oct', 'Nov', 'Dec', 'Jan 27', 'Feb']);
    const same = trendFor([], trendPeriods(periodFor(new Date(2026, 11, 10), 1), 1));
    expect(same.map((p) => p.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  });
});
