import { adjustmentFor } from '../adjustment';
import {
  validateAdjustmentEdit,
  validateAdjustmentForm,
  validateRefundForm,
  validateTransactionForm,
  type TransactionFormInput,
} from '../transaction-form';
import {
  balanceDeltas,
  canDeleteExpense,
  deleteDeltas,
  editDeltas,
  groupByDate,
  matchesFilter,
  periodTotals,
  refundCapacity,
  spentByCategory,
  type BalanceDeltas,
  type BalanceShape,
  type Transaction,
} from '../transactions';

const expense = (amountMinor: number, accountId = 'a'): BalanceShape => ({
  type: 'expense',
  amountMinor,
  accountId,
  toAccountId: null,
});
const income = (amountMinor: number, accountId = 'a'): BalanceShape => ({
  type: 'income',
  amountMinor,
  accountId,
  toAccountId: null,
});
const transfer = (amountMinor: number, accountId = 'a', toAccountId = 'b'): BalanceShape => ({
  type: 'transfer',
  amountMinor,
  accountId,
  toAccountId,
});

/** Applies deltas to a set of balances. */
function apply(balances: Record<string, number>, deltas: BalanceDeltas) {
  const next = { ...balances };
  for (const [id, d] of Object.entries(deltas)) next[id] = (next[id] ?? 0) + d;
  return next;
}

describe('balanceDeltas (FR-045)', () => {
  it('income increases the account', () => {
    expect(balanceDeltas(income(500))).toEqual({ a: 500 });
  });
  it('expense decreases the account', () => {
    expect(balanceDeltas(expense(500))).toEqual({ a: -500 });
  });
  it('transfer moves money between two accounts and conserves the total', () => {
    const d = balanceDeltas(transfer(700));
    expect(d).toEqual({ a: -700, b: 700 });
    expect(Object.values(d).reduce((x, y) => x + y, 0)).toBe(0);
  });
  it('a transfer without a destination is a programming error', () => {
    expect(() => balanceDeltas({ ...transfer(1), toAccountId: null })).toThrow();
  });
});

describe('deleteDeltas', () => {
  it.each([expense(1234), income(99), transfer(5000)])(
    'creating then deleting nets to zero (%j)',
    (tx) => {
      const start = { a: 10_000, b: 3_000 };
      expect(apply(apply(start, balanceDeltas(tx)), deleteDeltas(tx))).toEqual(start);
    },
  );
});

describe('editDeltas', () => {
  it('applies only the difference when the amount changes', () => {
    expect(editDeltas(expense(500), expense(800))).toEqual({ a: -300 });
    expect(editDeltas(income(500), income(200))).toEqual({ a: -300 });
  });

  it('is empty when nothing that matters changed', () => {
    expect(editDeltas(expense(500), expense(500))).toEqual({});
  });

  it('moves the effect when the account changes', () => {
    expect(editDeltas(expense(500, 'a'), expense(500, 'b'))).toEqual({ a: 500, b: -500 });
  });

  it('handles a changed account and amount together', () => {
    expect(editDeltas(expense(500, 'a'), expense(900, 'b'))).toEqual({ a: 500, b: -900 });
  });

  it('handles transfers that change source, destination and amount', () => {
    expect(editDeltas(transfer(100, 'a', 'b'), transfer(250, 'b', 'c'))).toEqual({
      a: 100,
      b: -350,
      c: 250,
    });
  });

  it('equals delete-old then create-new for any pair', () => {
    const shapes = [
      expense(100, 'a'),
      expense(250, 'b'),
      income(70, 'a'),
      transfer(40, 'a', 'b'),
      transfer(90, 'b', 'a'),
    ];
    const start = { a: 1000, b: 2000 };
    for (const before of shapes) {
      for (const after of shapes) {
        if (before.type !== after.type) continue; // type is immutable (rules)
        const viaEdit = apply(apply(start, balanceDeltas(before)), editDeltas(before, after));
        const viaReplace = apply(
          apply(apply(start, balanceDeltas(before)), deleteDeltas(before)),
          balanceDeltas(after),
        );
        expect(viaEdit).toEqual(viaReplace);
      }
    }
  });
});

describe('periodTotals (FR-043)', () => {
  it('counts income and expenses and ignores transfers', () => {
    expect(
      periodTotals([
        { type: 'income', amountMinor: 10_000 },
        { type: 'expense', amountMinor: 2_500 },
        { type: 'expense', amountMinor: 500 },
        { type: 'transfer', amountMinor: 99_999 },
      ]),
    ).toEqual({ incomeMinor: 10_000, expenseMinor: 3_000, netMinor: 7_000 });
  });
  it('net can be negative and empty is zero', () => {
    expect(periodTotals([{ type: 'expense', amountMinor: 1 }]).netMinor).toBe(-1);
    expect(periodTotals([])).toEqual({ incomeMinor: 0, expenseMinor: 0, netMinor: 0 });
  });
});

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'x',
  type: 'expense',
  amountMinor: 1,
  accountId: 'a',
  toAccountId: null,
  categoryId: 'c',
  date: new Date(2027, 0, 5, 12),
  note: '',
  ...over,
});

describe('matchesFilter', () => {
  it('matches everything with an empty filter', () => {
    expect(matchesFilter(tx({}), {})).toBe(true);
  });
  it('filters by type and category', () => {
    expect(matchesFilter(tx({}), { type: 'income' })).toBe(false);
    expect(matchesFilter(tx({}), { categoryId: 'other' })).toBe(false);
    expect(matchesFilter(tx({}), { type: 'expense', categoryId: 'c' })).toBe(true);
  });
  it('an account filter also matches a transfer destination', () => {
    const t = tx({ type: 'transfer', accountId: 'a', toAccountId: 'b', categoryId: null });
    expect(matchesFilter(t, { accountId: 'a' })).toBe(true);
    expect(matchesFilter(t, { accountId: 'b' })).toBe(true);
    expect(matchesFilter(t, { accountId: 'z' })).toBe(false);
  });
});

describe('groupByDate (FR-042)', () => {
  it('groups consecutive items on the same local day', () => {
    const groups = groupByDate([
      tx({ id: '1', date: new Date(2027, 0, 5, 18) }),
      tx({ id: '2', date: new Date(2027, 0, 5, 9) }),
      tx({ id: '3', date: new Date(2027, 0, 4, 23, 59) }),
    ]);
    expect(groups.map((g) => [g.key, g.items.map((i) => i.id)])).toEqual([
      ['2027-01-05', ['1', '2']],
      ['2027-01-04', ['3']],
    ]);
  });
});

describe('validateTransactionForm', () => {
  const base: TransactionFormInput = {
    type: 'expense',
    amount: '12.50',
    accountId: 'a',
    toAccountId: '',
    categoryId: 'c',
    date: new Date(2027, 0, 5),
    note: '  lunch  ',
  };

  it('accepts a valid expense and trims the note', () => {
    const r = validateTransactionForm(base, 'USD');
    expect(r).toEqual({
      ok: true,
      data: {
        type: 'expense',
        amountMinor: 1250,
        accountId: 'a',
        toAccountId: null,
        categoryId: 'c',
        date: base.date,
        note: 'lunch',
      },
    });
  });

  it('rejects zero, negative and malformed amounts', () => {
    for (const amount of ['', '0', '-5', 'abc', '1.234']) {
      const r = validateTransactionForm({ ...base, amount }, 'USD');
      expect(r.ok).toBe(false);
    }
  });

  it('needs a category for income and expense but not a transfer', () => {
    expect(validateTransactionForm({ ...base, categoryId: '' }, 'USD').ok).toBe(false);
    const r = validateTransactionForm(
      { ...base, type: 'transfer', categoryId: 'c', toAccountId: 'b' },
      'USD',
    );
    expect(r).toMatchObject({ ok: true, data: { categoryId: null, toAccountId: 'b' } });
  });

  it('rejects a transfer to the same account or without a destination', () => {
    const same = validateTransactionForm({ ...base, type: 'transfer', toAccountId: 'a' }, 'USD');
    const none = validateTransactionForm({ ...base, type: 'transfer', toAccountId: '' }, 'USD');
    expect(same.ok).toBe(false);
    expect(none.ok).toBe(false);
  });

  it('rejects a missing date, missing account and a long note', () => {
    expect(validateTransactionForm({ ...base, date: null }, 'USD').ok).toBe(false);
    expect(validateTransactionForm({ ...base, accountId: '' }, 'USD').ok).toBe(false);
    expect(validateTransactionForm({ ...base, note: 'x'.repeat(201) }, 'USD').ok).toBe(false);
  });

  it('uses the currency minor units', () => {
    const r = validateTransactionForm({ ...base, amount: '1500' }, 'JPY');
    expect(r).toMatchObject({ ok: true, data: { amountMinor: 1500 } });
  });
});

describe('adjustments and refunds (FR-046 to FR-048, D-023)', () => {
  const adjustment = (amountMinor: number, direction: 'increase' | 'decrease'): BalanceShape => ({
    type: 'adjustment',
    amountMinor,
    accountId: 'a',
    toAccountId: null,
    direction,
  });
  const refund = (amountMinor: number, accountId = 'a'): BalanceShape => ({
    type: 'refund',
    amountMinor,
    accountId,
    toAccountId: null,
  });

  it('adjustments move the balance by direction and refunds raise it', () => {
    expect(balanceDeltas(adjustment(500, 'increase'))).toEqual({ a: 500 });
    expect(balanceDeltas(adjustment(500, 'decrease'))).toEqual({ a: -500 });
    expect(balanceDeltas(refund(300))).toEqual({ a: 300 });
  });

  it('an adjustment without a direction is refused', () => {
    expect(() =>
      balanceDeltas({ type: 'adjustment', amountMinor: 1, accountId: 'a', toAccountId: null }),
    ).toThrow();
  });

  it('create then delete nets to zero, edit equals delete-old plus create-new', () => {
    for (const tx of [adjustment(700, 'decrease'), refund(250)]) {
      expect(apply(apply({ a: 1000 }, balanceDeltas(tx)), deleteDeltas(tx))).toEqual({ a: 1000 });
    }
    const before = refund(250);
    const after = refund(400, 'b');
    const viaEdit = apply({ a: 1000, b: 0 }, editDeltas(before, after));
    const viaDeleteCreate = apply(
      apply({ a: 1000, b: 0 }, deleteDeltas(before)),
      balanceDeltas(after),
    );
    expect(viaEdit).toEqual(viaDeleteCreate);
  });

  const row = (
    type: Transaction['type'],
    amountMinor: number,
    categoryId: string | null = 'food',
  ) => ({ type, amountMinor, categoryId });

  it('period totals net refunds out of expenses and ignore adjustments', () => {
    const totals = periodTotals([
      row('income', 10000, 'salary'),
      row('expense', 4000),
      row('refund', 1500),
      row('adjustment', 99999, null),
    ]);
    expect(totals).toEqual({ incomeMinor: 10000, expenseMinor: 2500, netMinor: 7500 });
  });

  it('a refund in a later period reduces only that period, so it can go negative', () => {
    expect(periodTotals([row('expense', 4000)]).expenseMinor).toBe(4000);
    expect(periodTotals([row('refund', 1500)]).expenseMinor).toBe(-1500);
  });

  it('spending per category is expenses minus refunds', () => {
    expect(
      spentByCategory([
        row('expense', 4000, 'food'),
        row('expense', 1000, 'fuel'),
        row('refund', 1500, 'food'),
        row('income', 9000, 'salary'),
        row('adjustment', 5, null),
      ]),
    ).toEqual({ food: 2500, fuel: 1000 });
  });

  it('two refunds that together exceed the expense: the second no longer fits (I-6)', () => {
    const expense = { amountMinor: 5000, refundedMinor: 0 };
    expect(refundCapacity(expense)).toBe(5000);
    const afterFirst = { ...expense, refundedMinor: 3000 };
    expect(refundCapacity(afterFirst)).toBe(2000);
    expect(3000 > refundCapacity(afterFirst)).toBe(true);
    expect(refundCapacity({ amountMinor: 5000, refundedMinor: 5000 })).toBe(0);
  });

  it('an expense with refunds cannot be deleted until they are removed (FR-048)', () => {
    expect(canDeleteExpense({ type: 'expense', refundedMinor: 1 })).toBe(false);
    expect(canDeleteExpense({ type: 'expense', refundedMinor: 0 })).toBe(true);
    expect(canDeleteExpense({ type: 'refund', refundedMinor: 0 })).toBe(true);
  });
});

describe('adjustmentFor (FR-046)', () => {
  it('records the difference with the matching direction', () => {
    expect(adjustmentFor(10000, 12500)).toEqual({ direction: 'increase', amountMinor: 2500 });
    expect(adjustmentFor(10000, 7000)).toEqual({ direction: 'decrease', amountMinor: 3000 });
    expect(adjustmentFor(-500, 250)).toEqual({ direction: 'increase', amountMinor: 750 });
  });

  it('creates nothing when the balances match', () => {
    expect(adjustmentFor(4200, 4200)).toBeNull();
  });
});

describe('refund and adjustment forms', () => {
  const day = new Date(2026, 11, 1);

  it('rejects a refund above what remains', () => {
    const result = validateRefundForm(
      { amount: '30.01', accountId: 'a', date: day, note: '' },
      'USD',
      3000,
    );
    expect(result.ok).toBe(false);
    expect(
      validateRefundForm({ amount: '30.00', accountId: 'a', date: day, note: '' }, 'USD', 3000).ok,
    ).toBe(true);
  });

  it('accepts a negative real balance and rejects text', () => {
    const ok = validateAdjustmentForm({ actualBalance: '-12.50', date: day, note: ' x ' }, 'USD');
    expect(ok.ok && ok.data).toMatchObject({ actualMinor: -1250, note: 'x' });
    expect(validateAdjustmentForm({ actualBalance: 'abc', date: day, note: '' }, 'USD').ok).toBe(
      false,
    );
  });

  it('requires a positive amount to edit an adjustment', () => {
    const input = { amount: '0', direction: 'increase' as const, date: day, note: '' };
    expect(validateAdjustmentEdit(input, 'USD').ok).toBe(false);
    expect(validateAdjustmentEdit({ ...input, amount: '5' }, 'USD').ok).toBe(true);
  });
});
