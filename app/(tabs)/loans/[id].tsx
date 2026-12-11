import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatDay } from '@/components/DateField';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { canChangeLoan, outstandingMinor } from '@/domain/loans';
import { formatMinor, minorToInputText } from '@/domain/money';
import type { Transaction } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { loadRepayments, removeLoan, saveLoan } from '@/features/loans/actions';
import { LoanForm } from '@/features/loans/LoanForm';
import { useLoans } from '@/features/loans/loans-context';
import { confirmDestructive } from '@/lib/confirm';
import { radius, spacing, useTheme } from '@/theme';

/** One loan: amounts, status, repayments, and edit or delete while it has none (FR-112, FR-113). */
export default function LoanScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const { status, loans } = useLoans();
  const [repayments, setRepayments] = useState<Transaction[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const uid = user?.uid;
  // Reload on focus so a repayment added or removed on another screen shows up here.
  useFocusEffect(
    useCallback(() => {
      if (!uid || !id) return;
      let cancelled = false;
      loadRepayments(uid, id).then((list) => {
        if (!cancelled) setRepayments(list);
      });
      return () => {
        cancelled = true;
      };
    }, [uid, id]),
  );

  if (
    !uid ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    status === 'loading' ||
    status === 'idle'
  ) {
    return <CenteredMessage loading />;
  }
  const loan = loans.find((l) => l.id === id);
  if (!loan) {
    return (
      <CenteredMessage title="Loan not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const outstanding = outstandingMinor(loan);
  const changeable = canChangeLoan(loan);
  const accountName = accounts.accounts.find((a) => a.id === loan.accountId)?.name ?? 'Unknown';

  function askDelete() {
    confirmDestructive(
      'Delete loan?',
      'The account balance will be corrected. This cannot be undone.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeLoan(uid as string, loan!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">{loan.counterparty}</AppText>
      <View
        accessible
        accessibilityLabel={`${loan.kind === 'lent' ? 'Lent' : 'Borrowed'} ${formatMinor(loan.principalMinor, currency)}, repaid ${formatMinor(loan.repaidMinor, currency)}, outstanding ${formatMinor(outstanding, currency)}, ${loan.status}`}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.xs,
        }}
      >
        <AppText tone="secondary">
          {loan.kind === 'lent' ? 'Lent' : 'Borrowed'} ·{' '}
          {loan.status === 'open' ? 'Open' : 'Settled'}
        </AppText>
        <AppText variant="display">{formatMinor(outstanding, currency)}</AppText>
        <AppText variant="caption" tone="secondary">
          outstanding of {formatMinor(loan.principalMinor, currency)} · repaid{' '}
          {formatMinor(loan.repaidMinor, currency)}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {accountName} · {formatDay(loan.date)}
          {loan.dueDate ? ` · due ${formatDay(loan.dueDate)}` : ''}
        </AppText>
      </View>

      {outstanding > 0 ? (
        <Button title="Record repayment" onPress={() => router.push(`/loans/repay/${loan.id}`)} />
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <AppText variant="subtitle" bold>
          Repayments
        </AppText>
        {repayments === null ? (
          <AppText tone="secondary">Loading repayments…</AppText>
        ) : repayments.length === 0 ? (
          <AppText tone="secondary">No repayments yet.</AppText>
        ) : (
          repayments.map((r) => (
            <ListRow
              key={r.id}
              title={formatMinor(r.amountMinor, currency)}
              subtitle={`${formatDay(r.date)}${r.note ? ` · ${r.note}` : ''}`}
              onPress={() => router.push(`/loans/repayment/${r.id}`)}
              accessibilityHint="Opens the repayment to edit or delete it"
            />
          ))
        )}
      </View>

      {changeable ? (
        <View style={{ gap: spacing.md }}>
          <AppText variant="subtitle" bold>
            Edit loan
          </AppText>
          <LoanForm
            key={`${loan.principalMinor}-${loan.accountId}-${loan.counterparty}`}
            initial={{
              kind: loan.kind,
              counterparty: loan.counterparty,
              amount: minorToInputText(loan.principalMinor, currency),
              accountId: loan.accountId,
              date: loan.date,
              dueDate: loan.dueDate,
              note: loan.note,
            }}
            kindLocked
            showCancel={false}
            submitLabel="Save changes"
            currency={currency}
            accounts={accounts.accounts}
            onSubmit={(input) => saveLoan(uid, loan.id, currency, input)}
          />
          {error ? (
            <AppText tone="danger" accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <Button
            title="Delete loan"
            variant="secondary"
            textColor={colors.danger}
            onPress={askDelete}
            disabled={busy}
          />
        </View>
      ) : (
        <AppText tone="secondary">
          This loan has repayments, so it cannot be edited or deleted. Delete its repayments first.
        </AppText>
      )}
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
