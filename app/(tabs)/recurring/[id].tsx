import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatDay } from '@/components/DateField';
import { Screen } from '@/components/Screen';
import { minorToInputText } from '@/domain/money';
import { DEFAULT_REMINDER_DAYS, ruleStatus } from '@/domain/recurring';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { removeRule, saveRule, setActive } from '@/features/recurring/actions';
import { RecurringForm } from '@/features/recurring/RecurringForm';
import { useRecurring } from '@/features/recurring/recurring-context';
import { confirmDestructive } from '@/lib/confirm';
import { spacing, useTheme } from '@/theme';

/** One rule: edit it, pause or resume it, or delete it (FR-073). Past transactions never change. */
export default function RecurringRuleScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const { status, rules } = useRecurring();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  if (
    !user ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready' ||
    status === 'loading' ||
    status === 'idle'
  ) {
    return <CenteredMessage loading />;
  }
  const rule = rules.find((r) => r.id === id);
  if (!rule) {
    return (
      <CenteredMessage title="Rule not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const uid = user.uid;
  const { currency } = profile.profile;
  const state = ruleStatus(rule);

  async function toggle() {
    setBusy(true);
    setError(undefined);
    const result = await setActive(uid, rule!.id, !rule!.active);
    setBusy(false);
    if (!result.ok) setError(result.error);
  }

  function askDelete() {
    confirmDestructive(
      'Delete rule?',
      'Transactions it already created stay in your history. No more will be created.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeRule(uid, rule!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">Recurring rule</AppText>
      <AppText tone="secondary">
        {state === 'paused'
          ? 'Paused. Nothing is created until you resume; resuming skips what was missed.'
          : state === 'ended'
            ? 'Ended. Its end date has passed, so nothing more is created.'
            : `Next due ${formatDay(rule.nextDueDate)}. Edits affect future occurrences only.`}
      </AppText>
      <RecurringForm
        key={`${rule.amountMinor}-${rule.accountId}-${rule.categoryId}-${rule.endDate?.getTime() ?? 0}-${rule.reminderDaysBefore}`}
        initial={{
          type: rule.type,
          amount: minorToInputText(rule.amountMinor, currency),
          accountId: rule.accountId,
          categoryId: rule.categoryId,
          frequency: rule.frequency,
          startDate: rule.startDate,
          endDate: rule.endDate,
          reminderOn: rule.reminderDaysBefore !== null,
          reminderDays: rule.reminderDaysBefore ?? DEFAULT_REMINDER_DAYS,
        }}
        locked
        showCancel={false}
        submitLabel="Save changes"
        currency={currency}
        accounts={accounts.accounts}
        categories={categories.categories}
        onSubmit={(input) => saveRule(uid, rule.id, currency, input)}
      />
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <View style={{ gap: spacing.md }}>
        <Button
          title={rule.active ? 'Pause rule' : 'Resume rule'}
          variant="secondary"
          onPress={toggle}
          disabled={busy}
        />
        <Button
          title="Delete rule"
          variant="secondary"
          textColor={colors.danger}
          onPress={askDelete}
          disabled={busy}
        />
      </View>
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
