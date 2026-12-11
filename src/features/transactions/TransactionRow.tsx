import { useRouter } from 'expo-router';

import { CategoryIcon, PlainIcon } from '@/components/CategoryIcon';
import { ListRow } from '@/components/ListRow';
import type { Account } from '@/domain/accounts';
import type { Category } from '@/domain/categories';
import { loanTransactionTitle } from '@/domain/loans';
import { formatMinor } from '@/domain/money';
import { transactionTypeLabel, type Transaction } from '@/domain/transactions';
import { useLoans } from '../loans/loans-context';
import { useTheme } from '@/theme';

type Props = {
  transaction: Transaction;
  accounts: readonly Account[];
  categories: readonly Category[];
  currency: string;
};

/** One row in the transaction list: category, account, signed amount (FR-042). */
export function TransactionRow({ transaction: tx, accounts, categories, currency }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const { loans } = useLoans();
  const nameOf = (id: string | null) =>
    accounts.find((a) => a.id === id)?.name ?? 'Unknown account';
  const category = categories.find((c) => c.id === tx.categoryId);

  const isTransfer = tx.type === 'transfer';
  const isAdjustment = tx.type === 'adjustment';
  const isRefund = tx.type === 'refund';
  const isLoan = tx.type === 'loan' || tx.type === 'loanRepayment';
  const loan = isLoan ? loans.find((l) => l.id === tx.loanId) : undefined;
  const title = isLoan
    ? loanTransactionTitle(tx.type as 'loan' | 'loanRepayment', loan?.kind, loan?.counterparty)
    : isTransfer
      ? 'Transfer'
      : isAdjustment
        ? 'Balance adjustment'
        : isRefund
          ? `Refund · ${category?.name ?? 'Unknown category'}`
          : (category?.name ?? 'Unknown category');
  const where = isTransfer
    ? `${nameOf(tx.accountId)} → ${nameOf(tx.toAccountId)}`
    : nameOf(tx.accountId);
  const subtitle = tx.note ? `${where} · ${tx.note}` : where;
  // Money into the account is +, out is −. A loan's direction depends on its kind (D-023).
  const loanIn = tx.type === 'loan' ? loan?.kind === 'borrowed' : loan?.kind === 'lent';
  const sign =
    tx.type === 'income' || tx.type === 'refund'
      ? '+'
      : tx.type === 'expense'
        ? '−'
        : isAdjustment
          ? tx.direction === 'decrease'
            ? '−'
            : '+'
          : isLoan && loan
            ? loanIn
              ? '+'
              : '−'
            : '';
  // Refunds and adjustments are not income or spending, so they stay neutral (FR-045).
  const color =
    tx.type === 'income' ? colors.income : tx.type === 'expense' ? colors.expense : undefined;

  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      left={
        isTransfer ? (
          <PlainIcon name="swap-horizontal" tone="textSecondary" />
        ) : isAdjustment ? (
          <PlainIcon name="scale-balance" tone="textSecondary" />
        ) : isLoan ? (
          <PlainIcon name="handshake-outline" tone="textSecondary" />
        ) : (
          <CategoryIcon icon={category?.icon ?? ''} color={category?.color ?? 'gray'} />
        )
      }
      right={`${sign}${formatMinor(tx.amountMinor, currency)}`}
      rightColor={color}
      onPress={() =>
        router.push(
          tx.type === 'loan' && tx.loanId
            ? `/loans/${tx.loanId}`
            : tx.type === 'loanRepayment'
              ? `/loans/repayment/${tx.id}`
              : `/transactions/${tx.id}`,
        )
      }
      accessibilityHint={`${transactionTypeLabel(tx.type)}. Opens it to edit`}
    />
  );
}
