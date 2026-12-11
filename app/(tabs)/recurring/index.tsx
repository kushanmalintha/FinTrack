import { useRouter } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { PlainIcon } from '@/components/CategoryIcon';
import { formatDay } from '@/components/DateField';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { formatMinor } from '@/domain/money';
import { FREQUENCIES } from '@/domain/recurrence';
import { ruleStatus, sortRules, type RecurringRule } from '@/domain/recurring';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { useRecurring } from '@/features/recurring/recurring-context';
import { spacing } from '@/theme';
import { View } from 'react-native';

/** The recurring rules: what repeats, when it is next due, and which are paused or ended. */
export default function RecurringScreen() {
  const router = useRouter();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const { status, rules, retry } = useRecurring();

  if (
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready' ||
    status === 'loading' ||
    status === 'idle'
  ) {
    return <CenteredMessage loading />;
  }
  if (status === 'error') {
    return (
      <CenteredMessage title="Could not load your recurring bills" message="Check your connection.">
        <Button title="Try again" onPress={retry} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;

  const row = (rule: RecurringRule) => {
    const state = ruleStatus(rule);
    const category = categories.categories.find((c) => c.id === rule.categoryId);
    const missing = !category || !accounts.accounts.some((a) => a.id === rule.accountId);
    const frequency = FREQUENCIES.find((f) => f.frequency === rule.frequency)?.label ?? '';
    const next = missing
      ? 'Needs attention: its account or category was removed'
      : state === 'paused'
        ? 'Paused'
        : state === 'ended'
          ? 'Ended'
          : `Next ${formatDay(rule.nextDueDate)}`;
    const sign = rule.type === 'expense' ? '−' : '+';
    return (
      <ListRow
        key={rule.id}
        title={category?.name ?? 'Unknown category'}
        subtitle={`${frequency} · ${next}`}
        left={<PlainIcon name="repeat" tone="textSecondary" />}
        right={`${sign}${formatMinor(rule.amountMinor, currency)}`}
        muted={state !== 'active'}
        onPress={() => router.push(`/recurring/${rule.id}`)}
        accessibilityHint="Opens the rule to edit, pause or delete it"
      />
    );
  };

  return (
    <Screen>
      <AppText variant="title">Recurring bills</AppText>
      <AppText tone="secondary">
        Missed occurrences are created when you open the app. Nothing runs while it is closed.
      </AppText>
      <Button title="Add recurring rule" onPress={() => router.push('/recurring/new')} />
      <View style={{ gap: spacing.sm }}>
        {rules.length === 0 ? (
          <AppText tone="secondary">No recurring rules yet. Add rent, a salary or a bill.</AppText>
        ) : (
          sortRules(rules).map(row)
        )}
      </View>
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
