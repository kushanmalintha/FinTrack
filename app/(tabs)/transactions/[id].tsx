import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { formatMinor, minorToInputText } from '@/domain/money';
import { refundCapacity, type Transaction } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useTheme } from '@/theme';
import { useCategories } from '@/features/categories/categories-context';
import { useBudgetAlerts } from '@/features/budgets/use-budget-alerts';
import {
  loadExpenseRefunds,
  loadTransaction,
  removeTransaction,
  saveAdjustment,
  saveRefund,
  saveTransaction,
  type ExpenseRefunds,
} from '@/features/transactions/actions';
import { AdjustmentEditForm } from '@/features/transactions/AdjustmentEditForm';
import { RefundForm } from '@/features/transactions/RefundForm';
import { TransactionForm } from '@/features/transactions/TransactionForm';
import { confirmDestructive } from '@/lib/confirm';

export default function EditTransactionScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const [loaded, setLoaded] = useState<{ id: string; tx: Transaction | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [refunds, setRefunds] = useState<ExpenseRefunds | null>(null);
  const checkAlerts = useBudgetAlerts();

  const uid = user?.uid;
  // Reload on focus, so coming back from the refund screen shows the new totals.
  useFocusEffect(
    useCallback(() => {
      if (!uid || !id) return;
      let cancelled = false;
      loadTransaction(uid, id).then((tx) => {
        if (!cancelled) setLoaded({ id, tx });
      });
      return () => {
        cancelled = true;
      };
    }, [uid, id]),
  );

  // An expense shows what has been refunded so far (FR-047, FR-048).
  const expenseTx = loaded?.id === id && loaded.tx?.type === 'expense' ? loaded.tx : null;
  useEffect(() => {
    if (!uid || !expenseTx) return;
    let cancelled = false;
    loadExpenseRefunds(uid, expenseTx).then((result) => {
      if (!cancelled) setRefunds(result);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, expenseTx]);

  if (
    !uid ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready' ||
    loaded?.id !== id
  ) {
    return <CenteredMessage loading />;
  }
  const tx = loaded.tx;
  if (!tx) {
    return (
      <CenteredMessage title="Transaction not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;

  const hasRefunds = tx.type === 'expense' && (tx.refundedMinor ?? 0) > 0;

  function askDelete() {
    confirmDestructive(
      'Delete transaction?',
      tx!.type === 'refund'
        ? 'The account balance and the expense will be corrected. This cannot be undone.'
        : 'The account balance will be corrected. This cannot be undone.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeTransaction(uid as string, tx!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  const title =
    tx.type === 'adjustment'
      ? 'Edit adjustment'
      : tx.type === 'refund'
        ? 'Edit refund'
        : 'Edit transaction';

  return (
    <Screen>
      <AppText variant="title">{title}</AppText>
      {tx.type === 'adjustment' ? (
        <AdjustmentEditForm
          initial={{
            amount: minorToInputText(tx.amountMinor, currency),
            direction: tx.direction ?? 'increase',
            date: tx.date,
            note: tx.note,
          }}
          currency={currency}
          onSubmit={(input) => saveAdjustment(uid, tx.id, currency, input)}
        />
      ) : tx.type === 'refund' ? (
        <RefundEdit tx={tx} uid={uid} currency={currency} accounts={accounts.accounts} />
      ) : (
        <>
          {hasRefunds ? (
            <AppText tone="secondary">
              Refunded {formatMinor(tx.refundedMinor ?? 0, currency)} so far. The category cannot
              change and the amount cannot go below that.
            </AppText>
          ) : null}
          <TransactionForm
            initial={{
              type: tx.type as 'income' | 'expense' | 'transfer',
              amount: minorToInputText(tx.amountMinor, currency),
              accountId: tx.accountId,
              toAccountId: tx.toAccountId ?? '',
              categoryId: tx.categoryId ?? '',
              date: tx.date,
              note: tx.note,
            }}
            typeLocked
            lockCategory={hasRefunds}
            submitLabel="Save changes"
            currency={currency}
            accounts={accounts.accounts}
            categories={categories.categories}
            onSubmit={async (input) => {
              const result = await saveTransaction(uid, tx.id, currency, input);
              if (result.ok) checkAlerts(input);
              return result;
            }}
          />
        </>
      )}
      {tx.type === 'expense' && refundCapacity(tx) > 0 ? (
        <Button
          title="Record refund"
          variant="secondary"
          onPress={() => router.push(`/transactions/refund/${tx.id}`)}
        />
      ) : null}
      {refunds && refunds.refunds.length > 0 ? (
        <>
          <AppText variant="caption" tone="secondary" bold>
            Refunds on this expense
          </AppText>
          {refunds.refunds.map((r) => (
            <Button
              key={r.id}
              title={`${formatMinor(r.amountMinor, currency)} · ${r.date.toLocaleDateString()}`}
              variant="text"
              onPress={() => router.push(`/transactions/${r.id}`)}
            />
          ))}
        </>
      ) : null}
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button
        title="Delete transaction"
        variant="secondary"
        textColor={colors.danger}
        onPress={askDelete}
        disabled={busy || hasRefunds}
      />
      {hasRefunds ? (
        <AppText tone="secondary">
          Delete this expense&apos;s refunds first, then it can be deleted.
        </AppText>
      ) : null}
    </Screen>
  );
}

function RefundEdit({
  tx,
  uid,
  currency,
  accounts,
}: {
  tx: Transaction;
  uid: string;
  currency: string;
  accounts: React.ComponentProps<typeof RefundForm>['accounts'];
}) {
  const [maxMinor, setMaxMinor] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!tx.refundOfId) return;
    loadTransaction(uid, tx.refundOfId).then((expense) => {
      // The most this refund can become: what is left on the expense plus its own amount.
      if (!cancelled)
        setMaxMinor(expense ? refundCapacity(expense) + tx.amountMinor : tx.amountMinor);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, tx.refundOfId, tx.amountMinor]);

  if (maxMinor === null) return <CenteredMessage loading />;
  return (
    <RefundForm
      initial={{
        amount: minorToInputText(tx.amountMinor, currency),
        accountId: tx.accountId,
        date: tx.date,
        note: tx.note,
      }}
      submitLabel="Save changes"
      currency={currency}
      accounts={accounts}
      onSubmit={(input) => saveRefund(uid, tx.id, currency, maxMinor, input)}
    />
  );
}
