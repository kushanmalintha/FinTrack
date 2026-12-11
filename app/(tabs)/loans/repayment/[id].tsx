import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { outstandingMinor } from '@/domain/loans';
import { minorToInputText } from '@/domain/money';
import type { Transaction } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { removeRepayment, saveRepayment } from '@/features/loans/actions';
import { useLoans } from '@/features/loans/loans-context';
import { loadTransaction } from '@/features/transactions/actions';
import { RefundForm } from '@/features/transactions/RefundForm';
import { confirmDestructive } from '@/lib/confirm';
import { useTheme } from '@/theme';

/** Edits or deletes one repayment (FR-041, FR-111). */
export default function EditRepaymentScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const { status, loans } = useLoans();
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
    status === 'loading' ||
    status === 'idle' ||
    loaded?.id !== id
  ) {
    return <CenteredMessage loading />;
  }
  const tx = loaded.tx;
  const loan = tx?.loanId ? loans.find((l) => l.id === tx.loanId) : undefined;
  if (!tx || tx.type !== 'loanRepayment' || !loan) {
    return (
      <CenteredMessage title="Repayment not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  // The most this repayment can become: what is left plus its own amount.
  const maxMinor = outstandingMinor(loan) + tx.amountMinor;
  const lent = loan.kind === 'lent';

  function askDelete() {
    confirmDestructive(
      'Delete repayment?',
      'The account balance and the loan will be corrected. This cannot be undone.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeRepayment(uid as string, tx!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">Edit repayment</AppText>
      <AppText tone="secondary">{loan.counterparty}</AppText>
      <RefundForm
        initial={{
          amount: minorToInputText(tx.amountMinor, currency),
          accountId: tx.accountId,
          date: tx.date,
          note: tx.note,
        }}
        amountLabel="Repayment amount"
        accountLabel={lent ? 'Money received into' : 'Money paid from'}
        submitLabel="Save changes"
        currency={currency}
        accounts={accounts.accounts}
        onSubmit={(input) => saveRepayment(uid, tx.id, currency, maxMinor, input)}
      />
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button
        title="Delete repayment"
        variant="secondary"
        textColor={colors.danger}
        onPress={askDelete}
        disabled={busy}
      />
    </Screen>
  );
}
