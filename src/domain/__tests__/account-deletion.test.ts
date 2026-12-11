import {
  MAX_BATCH,
  planDeletion,
  type DeletionOp,
  type DeletionSnapshot,
  type DeletionTransaction,
} from '../account-deletion';

const empty: DeletionSnapshot = {
  transactions: [],
  loans: [],
  goals: [],
  accountIds: [],
  categoryIds: [],
  budgetIds: [],
  recurringIds: [],
};

const tx = (over: Partial<DeletionTransaction> & { id: string }): DeletionTransaction => ({
  type: 'expense',
  amountMinor: 1000,
  refundOfId: null,
  refundedMinor: 0,
  loanId: null,
  ...over,
});

const key = (op: DeletionOp) => `${op.kind}:${op.path.join('/')}`;
const deleted = (steps: DeletionOp[][]) =>
  steps
    .flat()
    .filter((o) => o.kind === 'delete')
    .map((o) => o.path.join('/'));

describe('planDeletion', () => {
  it('ends with the profile and nothing after it', () => {
    const steps = planDeletion({ ...empty, accountIds: ['a1'] });
    expect(steps[steps.length - 1]).toEqual([{ kind: 'delete', path: [] }]);
    expect(deleted(steps)).toEqual(['accounts/a1', '']);
  });

  it('deletes each refund on its own and lowers the expense by that refund', () => {
    const steps = planDeletion({
      ...empty,
      transactions: [
        tx({ id: 'e1', refundedMinor: 700 }),
        tx({ id: 'r1', type: 'refund', refundOfId: 'e1', amountMinor: 300 }),
        tx({ id: 'r2', type: 'refund', refundOfId: 'e1', amountMinor: 400 }),
      ],
    });
    expect(steps[0].map(key)).toEqual(['delete:transactions/r1', 'update:transactions/e1']);
    expect(steps[0][1]).toMatchObject({ data: { refundedMinor: 400 }, stamp: true });
    expect(steps[1][1]).toMatchObject({ data: { refundedMinor: 0 } });
    // The expense itself is deleted only after its refunds.
    const order = deleted(steps);
    expect(order.indexOf('transactions/e1')).toBeGreaterThan(order.indexOf('transactions/r2'));
  });

  it('deletes each repayment on its own, then the loan with its principal', () => {
    const steps = planDeletion({
      ...empty,
      loans: [{ id: 'l1', principalMinor: 1000, repaidMinor: 1000 }],
      transactions: [
        tx({ id: 'l1_principal', type: 'loan', loanId: 'l1' }),
        tx({ id: 'p1', type: 'loanRepayment', loanId: 'l1', amountMinor: 600 }),
        tx({ id: 'p2', type: 'loanRepayment', loanId: 'l1', amountMinor: 400 }),
      ],
    });
    expect(steps[0][1]).toMatchObject({
      path: ['loans', 'l1'],
      data: { repaidMinor: 400, status: 'open' },
    });
    expect(steps[1][1]).toMatchObject({ data: { repaidMinor: 0, status: 'open' } });
    expect(steps[2].map(key).sort()).toEqual([
      'delete:loans/l1',
      'delete:transactions/l1_principal',
    ]);
    expect(deleted(steps).filter((p) => p === 'transactions/l1_principal')).toHaveLength(1);
  });

  it('deletes a goal before its contributions', () => {
    const steps = planDeletion({ ...empty, goals: [{ id: 'g1', contributionIds: ['c1', 'c2'] }] });
    expect(steps[0].map(key)).toEqual([
      'delete:goals/g1',
      'delete:goals/g1/contributions/c1',
      'delete:goals/g1/contributions/c2',
    ]);
  });

  it('splits large collections into batches under the limit', () => {
    const accountIds = Array.from({ length: MAX_BATCH * 2 + 5 }, (_, i) => `a${i}`);
    const contributionIds = Array.from({ length: MAX_BATCH + 10 }, (_, i) => `c${i}`);
    const steps = planDeletion({
      ...empty,
      accountIds,
      goals: [{ id: 'g1', contributionIds }],
    });
    expect(Math.max(...steps.map((s) => s.length))).toBeLessThanOrEqual(MAX_BATCH);
    expect(deleted(steps).filter((p) => p.startsWith('accounts/'))).toHaveLength(accountIds.length);
    expect(deleted(steps).filter((p) => p.includes('contributions'))).toHaveLength(
      contributionIds.length,
    );
  });

  it('deletes every document exactly once', () => {
    const steps = planDeletion({
      ...empty,
      transactions: [tx({ id: 't1' }), tx({ id: 't2', type: 'income' })],
      accountIds: ['a'],
      categoryIds: ['c'],
      budgetIds: ['overall'],
      recurringIds: ['r'],
    });
    const all = deleted(steps);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toEqual(
      expect.arrayContaining([
        'transactions/t1',
        'transactions/t2',
        'accounts/a',
        'categories/c',
        'budgets/overall',
        'recurring/r',
        '',
      ]),
    );
  });
});
