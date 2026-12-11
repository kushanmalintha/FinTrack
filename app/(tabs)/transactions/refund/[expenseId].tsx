import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { formatMinor, minorToInputText } from '@/domain/money';
import { refundCapacity, type Transaction } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { addRefund, loadTransaction } from '@/features/transactions/actions';
import { RefundForm } from '@/features/transactions/RefundForm';

/** Records a refund against one expense (FR-047). */
export default function NewRefundScreen() {
  const router = useRouter();
  const { expenseId } = useLocalSearchParams<{ expenseId: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const [loaded, setLoaded] = useState<{ id: string; tx: Transaction | null } | null>(null);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !expenseId) return;
    let cancelled = false;
    loadTransaction(uid, expenseId).then((tx) => {
      if (!cancelled) setLoaded({ id: expenseId, tx });
    });
    return () => {
      cancelled = true;
    };
  }, [uid, expenseId]);

  if (
    !uid ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready' ||
    loaded?.id !== expenseId
  ) {
    return <CenteredMessage loading />;
  }
  const expense = loaded.tx;
  if (!expense || expense.type !== 'expense') {
    return (
      <CenteredMessage title="Expense not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const remaining = refundCapacity(expense);
  if (remaining === 0) {
    return (
      <CenteredMessage title="Fully refunded" message="This expense has been refunded in full.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const category = categories.categories.find((c) => c.id === expense.categoryId);

  return (
    <Screen>
      <AppText variant="title">Record refund</AppText>
      <AppText tone="secondary">
        {category?.name ?? 'Expense'} · {formatMinor(expense.amountMinor, currency)}. You can refund
        up to {formatMinor(remaining, currency)} more. The refund lowers spending in the budget
        period of the refund&apos;s date, not of the expense.
      </AppText>
      <RefundForm
        initial={{
          amount: minorToInputText(remaining, currency),
          accountId: expense.accountId,
          date: new Date(),
          note: '',
        }}
        submitLabel="Save refund"
        currency={currency}
        accounts={accounts.accounts}
        onSubmit={(input) => addRefund(uid, expense.id, currency, remaining, input)}
      />
    </Screen>
  );
}
