import { addMinor, subtractMinor } from './money';

export type LoanKind = 'lent' | 'borrowed';
export type LoanStatus = 'open' | 'settled';

export const LOAN_KINDS: readonly { kind: LoanKind; label: string }[] = [
  { kind: 'lent', label: 'I lent money' },
  { kind: 'borrowed', label: 'I borrowed money' },
];

export type Loan = {
  id: string;
  counterparty: string;
  kind: LoanKind;
  principalMinor: number;
  repaidMinor: number;
  accountId: string;
  date: Date;
  dueDate: Date | null;
  note: string;
  status: LoanStatus;
};

/** The id of the `loan` transaction that holds a loan's principal (I-7). */
export function principalTransactionId(loanId: string): string {
  return `${loanId}_principal`;
}

/** What is still owed on a loan. */
export function outstandingMinor(loan: Pick<Loan, 'principalMinor' | 'repaidMinor'>): number {
  return subtractMinor(loan.principalMinor, loan.repaidMinor);
}

/** Open until nothing is outstanding, then settled (FR-112). */
export function loanStatusFor(principalMinor: number, repaidMinor: number): LoanStatus {
  return repaidMinor >= principalMinor ? 'settled' : 'open';
}

/** A loan with repayments cannot be edited or deleted until they are removed (FR-113). */
export function canChangeLoan(loan: Pick<Loan, 'repaidMinor'>): boolean {
  return loan.repaidMinor === 0;
}

/** A repayment cannot exceed what is outstanding (FR-113, I-7). */
export function canRepay(loan: Pick<Loan, 'principalMinor' | 'repaidMinor'>, amountMinor: number) {
  return amountMinor > 0 && amountMinor <= outstandingMinor(loan);
}

export type DebtTotals = { owedToYouMinor: number; youOweMinor: number };

/** Outstanding amounts across open loans: what others owe the user and what the user owes. */
export function debtTotals(loans: readonly Loan[]): DebtTotals {
  let owedToYouMinor = 0;
  let youOweMinor = 0;
  for (const loan of loans) {
    if (loan.status !== 'open') continue;
    if (loan.kind === 'lent') owedToYouMinor = addMinor(owedToYouMinor, outstandingMinor(loan));
    else youOweMinor = addMinor(youOweMinor, outstandingMinor(loan));
  }
  return { owedToYouMinor, youOweMinor };
}

/** Open loans first by due date (no due date last), then by newest. Settled loans after. */
export function sortLoans(loans: readonly Loan[]): Loan[] {
  const rank = (l: Loan) => (l.status === 'open' ? 0 : 1);
  return [...loans].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.status === 'open') {
      const da = a.dueDate?.getTime() ?? Infinity;
      const db = b.dueDate?.getTime() ?? Infinity;
      if (da !== db) return da - db;
    }
    return b.date.getTime() - a.date.getTime();
  });
}

/** "Loan to Sam", "Repayment from Sam" and so on, for list rows. */
export function loanTransactionTitle(
  type: 'loan' | 'loanRepayment',
  kind: LoanKind | undefined,
  counterparty: string | undefined,
): string {
  const name = counterparty ?? 'unknown';
  if (type === 'loan') return kind === 'borrowed' ? `Loan from ${name}` : `Loan to ${name}`;
  return kind === 'borrowed' ? `Repayment to ${name}` : `Repayment from ${name}`;
}
