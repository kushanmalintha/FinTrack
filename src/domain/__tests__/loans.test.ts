import { validateLoanForm, validateRepaymentForm } from '../loan-form';
import {
  canChangeLoan,
  canRepay,
  debtTotals,
  loanStatusFor,
  loanTransactionTitle,
  outstandingMinor,
  principalTransactionId,
  sortLoans,
  type Loan,
} from '../loans';
import {
  balanceDeltas,
  deleteDeltas,
  editDeltas,
  periodTotals,
  spentByCategory,
  type BalanceShape,
} from '../transactions';

const loan = (over: Partial<Loan> = {}): Loan => ({
  id: 'l1',
  counterparty: 'Sam',
  kind: 'lent',
  principalMinor: 10000,
  repaidMinor: 0,
  accountId: 'a',
  date: new Date(2026, 10, 1),
  dueDate: null,
  note: '',
  status: 'open',
  ...over,
});

const shape = (
  type: 'loan' | 'loanRepayment',
  loanKind: 'lent' | 'borrowed',
  amountMinor: number,
  accountId = 'a',
): BalanceShape => ({ type, amountMinor, accountId, toAccountId: null, loanKind });

describe('balance effect of loans and repayments (D-023)', () => {
  it('lending lowers the balance and borrowing raises it', () => {
    expect(balanceDeltas(shape('loan', 'lent', 5000))).toEqual({ a: -5000 });
    expect(balanceDeltas(shape('loan', 'borrowed', 5000))).toEqual({ a: 5000 });
  });

  it('repayments go the other way', () => {
    expect(balanceDeltas(shape('loanRepayment', 'lent', 2000))).toEqual({ a: 2000 });
    expect(balanceDeltas(shape('loanRepayment', 'borrowed', 2000))).toEqual({ a: -2000 });
  });

  it('a loan without its kind is refused', () => {
    expect(() =>
      balanceDeltas({ type: 'loan', amountMinor: 1, accountId: 'a', toAccountId: null }),
    ).toThrow();
  });

  it('a loan and all its repayments, then deleting everything, nets to zero', () => {
    for (const kind of ['lent', 'borrowed'] as const) {
      const all = [shape('loan', kind, 10000), shape('loanRepayment', kind, 4000)];
      let balance = 50000;
      for (const tx of all) balance += balanceDeltas(tx).a ?? 0;
      for (const tx of all) balance += deleteDeltas(tx).a ?? 0;
      expect(balance).toBe(50000);
    }
  });

  it('editing a repayment equals delete-old plus create-new, across accounts', () => {
    const before = shape('loanRepayment', 'lent', 3000, 'a');
    const after = shape('loanRepayment', 'lent', 4500, 'b');
    expect(editDeltas(before, after)).toEqual({ a: -3000, b: 4500 });
  });

  it('loans and repayments are not income, spending or budgets (FR-045)', () => {
    const rows = [
      { type: 'loan' as const, amountMinor: 9000, categoryId: null },
      { type: 'loanRepayment' as const, amountMinor: 4000, categoryId: null },
      { type: 'income' as const, amountMinor: 1000, categoryId: 'c' },
    ];
    expect(periodTotals(rows)).toEqual({ incomeMinor: 1000, expenseMinor: 0, netMinor: 1000 });
    expect(spentByCategory(rows)).toEqual({});
  });
});

describe('repayment limits (FR-113, I-7)', () => {
  it('rejects a repayment above the outstanding amount', () => {
    expect(canRepay(loan(), 10001)).toBe(false);
    expect(canRepay(loan(), 10000)).toBe(true);
    expect(canRepay(loan(), 0)).toBe(false);
  });

  it('several repayments reach exactly zero and then settle the loan', () => {
    let repaid = 0;
    const principal = 10000;
    for (const amount of [2500, 2500, 4000]) {
      expect(canRepay({ principalMinor: principal, repaidMinor: repaid }, amount)).toBe(true);
      repaid += amount;
      expect(loanStatusFor(principal, repaid)).toBe('open');
    }
    expect(outstandingMinor({ principalMinor: principal, repaidMinor: repaid })).toBe(1000);
    // Two repayments that together exceed the loan: the second no longer fits.
    expect(canRepay({ principalMinor: principal, repaidMinor: repaid }, 1001)).toBe(false);
    repaid += 1000;
    expect(outstandingMinor({ principalMinor: principal, repaidMinor: repaid })).toBe(0);
    expect(loanStatusFor(principal, repaid)).toBe('settled');
    expect(canRepay({ principalMinor: principal, repaidMinor: repaid }, 1)).toBe(false);
  });

  it('deleting a repayment reopens a settled loan', () => {
    expect(loanStatusFor(10000, 10000)).toBe('settled');
    expect(loanStatusFor(10000, 10000 - 500)).toBe('open');
  });

  it('a loan with repayments cannot be changed until they are deleted', () => {
    expect(canChangeLoan(loan({ repaidMinor: 1 }))).toBe(false);
    expect(canChangeLoan(loan({ repaidMinor: 0 }))).toBe(true);
  });
});

describe('debts overview (FR-114)', () => {
  it('totals outstanding amounts of open loans in each direction', () => {
    const loans = [
      loan({ id: '1', kind: 'lent', principalMinor: 10000, repaidMinor: 4000 }),
      loan({ id: '2', kind: 'lent', principalMinor: 3000 }),
      loan({ id: '3', kind: 'borrowed', principalMinor: 7000, repaidMinor: 2000 }),
      loan({ id: '4', kind: 'borrowed', principalMinor: 500, repaidMinor: 500, status: 'settled' }),
    ];
    expect(debtTotals(loans)).toEqual({ owedToYouMinor: 9000, youOweMinor: 5000 });
  });

  it('lists open loans by due date, then settled ones', () => {
    const sorted = sortLoans([
      loan({ id: 'settled', status: 'settled', repaidMinor: 10000 }),
      loan({ id: 'nodue' }),
      loan({ id: 'soon', dueDate: new Date(2026, 11, 20) }),
      loan({ id: 'later', dueDate: new Date(2027, 0, 5) }),
    ]);
    expect(sorted.map((l) => l.id)).toEqual(['soon', 'later', 'nodue', 'settled']);
  });

  it('names list rows by loan kind', () => {
    expect(loanTransactionTitle('loan', 'lent', 'Sam')).toBe('Loan to Sam');
    expect(loanTransactionTitle('loan', 'borrowed', 'Sam')).toBe('Loan from Sam');
    expect(loanTransactionTitle('loanRepayment', 'lent', 'Sam')).toBe('Repayment from Sam');
    expect(loanTransactionTitle('loanRepayment', 'borrowed', 'Sam')).toBe('Repayment to Sam');
  });

  it('puts the principal in a predictable transaction id (I-7)', () => {
    expect(principalTransactionId('abc')).toBe('abc_principal');
  });
});

describe('loan forms', () => {
  const day = new Date(2026, 10, 10);
  const input = {
    kind: 'lent' as const,
    counterparty: '  Sam ',
    amount: '100',
    accountId: 'a',
    date: day,
    dueDate: null,
    note: '',
  };

  it('accepts a valid loan and trims the name', () => {
    const result = validateLoanForm(input, 'USD');
    expect(result.ok && result.data).toMatchObject({ counterparty: 'Sam', principalMinor: 10000 });
  });

  it('rejects a missing name, a zero amount and a due date before the loan', () => {
    const result = validateLoanForm(
      { ...input, counterparty: ' ', amount: '0', dueDate: new Date(2026, 10, 1) },
      'USD',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['amount', 'counterparty', 'dueDate']);
    }
  });

  it('rejects a repayment above what is outstanding', () => {
    const base = { amount: '60.01', accountId: 'a', date: day, note: '' };
    expect(validateRepaymentForm(base, 'USD', 6000).ok).toBe(false);
    expect(validateRepaymentForm({ ...base, amount: '60' }, 'USD', 6000).ok).toBe(true);
  });
});
