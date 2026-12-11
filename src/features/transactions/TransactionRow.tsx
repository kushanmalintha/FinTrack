import { useRouter } from 'expo-router';

import { CategoryIcon, PlainIcon } from '@/components/CategoryIcon';
import { ListRow } from '@/components/ListRow';
import type { Account } from '@/domain/accounts';
import type { Category } from '@/domain/categories';
import { formatMinor } from '@/domain/money';
import { transactionTypeLabel, type Transaction } from '@/domain/transactions';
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
  const nameOf = (id: string | null) =>
    accounts.find((a) => a.id === id)?.name ?? 'Unknown account';
  const category = categories.find((c) => c.id === tx.categoryId);

  const isTransfer = tx.type === 'transfer';
  const isAdjustment = tx.type === 'adjustment';
  const isRefund = tx.type === 'refund';
  const title = isTransfer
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
  const sign =
    tx.type === 'income' || tx.type === 'refund'
      ? '+'
      : tx.type === 'expense'
        ? '−'
        : isAdjustment
          ? tx.direction === 'decrease'
            ? '−'
            : '+'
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
        ) : (
          <CategoryIcon icon={category?.icon ?? ''} color={category?.color ?? 'gray'} />
        )
      }
      right={`${sign}${formatMinor(tx.amountMinor, currency)}`}
      rightColor={color}
      onPress={() => router.push(`/transactions/${tx.id}`)}
      accessibilityHint={`${transactionTypeLabel(tx.type)}. Opens it to edit`}
    />
  );
}
