import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { PlainIcon } from '@/components/CategoryIcon';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { accountTypeLabel, activeAccounts, totalBalance } from '@/domain/accounts';
import { ACCOUNT_TYPE_ICONS } from '@/domain/category-icons';
import { formatMinor } from '@/domain/money';
import { currentPeriod } from '@/domain/periods';
import { periodTotals } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useProfile } from '@/features/auth/profile-context';
import { PeriodSummary } from '@/features/transactions/PeriodSummary';
import { usePeriodTransactions } from '@/features/transactions/use-period-transactions';
import { radius, spacing, useTheme } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const { status, accounts, retry } = useAccounts();
  const [showArchived, setShowArchived] = useState(false);

  const startDay = profile.status === 'ready' ? profile.profile.budgetStartDay : 1;
  const period = useMemo(() => currentPeriod(new Date(), startDay), [startDay]);
  const periodTx = usePeriodTransactions(
    profile.status === 'ready' ? period.start.getTime() : null,
    profile.status === 'ready' ? period.endExclusive.getTime() : null,
  );
  const totals = periodTx.state.status === 'ready' ? periodTotals(periodTx.state.data) : null;

  if (profile.status !== 'ready') return <CenteredMessage loading />;
  const { currency, displayName } = profile.profile;

  if (status === 'loading' || status === 'idle') return <CenteredMessage loading />;
  if (status === 'error') {
    return (
      <CenteredMessage title="Could not load your accounts" message="Check your connection.">
        <Button title="Try again" onPress={retry} />
      </CenteredMessage>
    );
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const active = activeAccounts(accounts).sort(byName);
  const archived = accounts.filter((a) => a.archived).sort(byName);

  const row = (account: (typeof accounts)[number]) => (
    <ListRow
      key={account.id}
      title={account.name}
      subtitle={`${accountTypeLabel(account.type)}${account.archived ? ' · Archived' : ''}`}
      left={<PlainIcon name={ACCOUNT_TYPE_ICONS[account.type]} tone="textSecondary" />}
      right={formatMinor(account.balanceMinor, currency)}
      muted={account.archived}
      onPress={() => router.push(`/accounts/${account.id}`)}
      accessibilityHint="Opens the account to edit it"
    />
  );

  return (
    <Screen fab={{ label: 'Add transaction', onPress: () => router.push('/transactions/new') }}>
      <AppText variant="title">{`Hello, ${displayName}`}</AppText>

      <View
        accessible
        accessibilityLabel={`Total balance ${formatMinor(totalBalance(accounts), currency)}`}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.xs,
        }}
      >
        <AppText tone="secondary">Total balance</AppText>
        <AppText variant="display">{formatMinor(totalBalance(accounts), currency)}</AppText>
        <AppText variant="caption" tone="secondary">
          Across {active.length} {active.length === 1 ? 'account' : 'accounts'}
        </AppText>
      </View>

      <PeriodSummary period={period} totals={totals} currency={currency} />

      <View style={{ gap: spacing.sm }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <AppText variant="subtitle" bold>
            Accounts
          </AppText>
          <Button
            title="+ Add account"
            variant="text"
            onPress={() => router.push('/accounts/new')}
          />
        </View>
        {active.length === 0 ? (
          <AppText tone="secondary">
            You have no accounts yet. Add one to start tracking your money.
          </AppText>
        ) : (
          active.map(row)
        )}
      </View>

      {archived.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            title={
              showArchived
                ? 'Hide archived accounts'
                : `Show archived accounts (${archived.length})`
            }
            variant="text"
            onPress={() => setShowArchived((v) => !v)}
          />
          {showArchived ? archived.map(row) : null}
        </View>
      ) : null}
    </Screen>
  );
}
