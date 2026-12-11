import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { PlainIcon } from '@/components/CategoryIcon';
import { formatDay } from '@/components/DateField';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { debtTotals, outstandingMinor, sortLoans, type Loan } from '@/domain/loans';
import { formatMinor } from '@/domain/money';
import { useProfile } from '@/features/auth/profile-context';
import { useLoans } from '@/features/loans/loans-context';
import { radius, spacing, useTheme } from '@/theme';

/** The debts overview: totals in each direction and the open loans (FR-114, FR-112). */
export default function DebtsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const { status, loans, retry } = useLoans();
  const [showSettled, setShowSettled] = useState(false);

  if (profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  if (status === 'error') {
    return (
      <CenteredMessage title="Could not load your loans" message="Check your connection.">
        <Button title="Try again" onPress={retry} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const totals = debtTotals(loans);
  const sorted = sortLoans(loans);
  const open = sorted.filter((l) => l.status === 'open');
  const settled = sorted.filter((l) => l.status === 'settled');

  const row = (loan: Loan) => {
    const due = loan.dueDate ? ` · due ${formatDay(loan.dueDate)}` : '';
    return (
      <ListRow
        key={loan.id}
        title={loan.counterparty}
        subtitle={`${loan.kind === 'lent' ? 'Lent' : 'Borrowed'}${due}`}
        left={
          <PlainIcon
            name={loan.kind === 'lent' ? 'arrow-top-right' : 'arrow-bottom-left'}
            tone="textSecondary"
          />
        }
        right={
          loan.status === 'open'
            ? `${formatMinor(outstandingMinor(loan), currency)} left`
            : 'Settled'
        }
        muted={loan.status === 'settled'}
        onPress={() => router.push(`/loans/${loan.id}`)}
        accessibilityHint="Opens the loan"
      />
    );
  };

  const totalCard = (label: string, minor: number) => (
    <View
      accessible
      accessibilityLabel={`${label} ${formatMinor(minor, currency)}`}
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.xs,
      }}
    >
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
      <AppText variant="subtitle" bold>
        {formatMinor(minor, currency)}
      </AppText>
    </View>
  );

  return (
    <Screen>
      <AppText variant="title">Debts</AppText>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        {totalCard('Owed to you', totals.owedToYouMinor)}
        {totalCard('You owe', totals.youOweMinor)}
      </View>
      <Button title="Add loan" onPress={() => router.push('/loans/new')} />
      <View style={{ gap: spacing.sm }}>
        <AppText variant="subtitle" bold>
          Open loans
        </AppText>
        {open.length === 0 ? (
          <AppText tone="secondary">No open loans. Money you lend or borrow shows up here.</AppText>
        ) : (
          open.map(row)
        )}
      </View>
      {settled.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            title={showSettled ? 'Hide settled loans' : `Show settled loans (${settled.length})`}
            variant="text"
            onPress={() => setShowSettled((v) => !v)}
          />
          {showSettled ? settled.map(row) : null}
        </View>
      ) : null}
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
