import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { minorToInputText } from '@/domain/money';
import type { Transaction } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useTheme } from '@/theme';
import { useCategories } from '@/features/categories/categories-context';
import {
  loadTransaction,
  removeTransaction,
  saveTransaction,
} from '@/features/transactions/actions';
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

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !id) return;
    let cancelled = false;
    loadTransaction(uid, id).then((tx) => {
      if (!cancelled) setLoaded({ id, tx });
    });
    return () => {
      cancelled = true;
    };
  }, [uid, id]);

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

  function askDelete() {
    confirmDestructive(
      'Delete transaction?',
      'The account balance will be corrected. This cannot be undone.',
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

  return (
    <Screen>
      <AppText variant="title">Edit transaction</AppText>
      <TransactionForm
        initial={{
          type: tx.type,
          amount: minorToInputText(tx.amountMinor, currency),
          accountId: tx.accountId,
          toAccountId: tx.toAccountId ?? '',
          categoryId: tx.categoryId ?? '',
          date: tx.date,
          note: tx.note,
        }}
        typeLocked
        submitLabel="Save changes"
        currency={currency}
        accounts={accounts.accounts}
        categories={categories.categories}
        onSubmit={(input) => saveTransaction(uid, tx.id, currency, input)}
      />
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
        disabled={busy}
      />
    </Screen>
  );
}
