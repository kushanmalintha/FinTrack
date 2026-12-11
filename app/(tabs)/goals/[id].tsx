import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatDay } from '@/components/DateField';
import { ListRow } from '@/components/ListRow';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import {
  canRemoveContribution,
  progressPercent,
  remainingMinor,
  type Contribution,
} from '@/domain/goals';
import { formatMinor, minorToInputText } from '@/domain/money';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import {
  loadContributions,
  removeContribution,
  removeGoal,
  saveGoal,
} from '@/features/goals/actions';
import { GoalForm } from '@/features/goals/GoalForm';
import { useGoals } from '@/features/goals/goals-context';
import { confirmDestructive } from '@/lib/confirm';
import { radius, spacing, useTheme } from '@/theme';

/** One goal: progress, contributions, edit and delete (FR-060, FR-061, FR-062). */
export default function GoalScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const { status, goals } = useGoals();
  const [contributions, setContributions] = useState<Contribution[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const uid = user?.uid;
  // Reload on focus and after a removal, so history matches the saved amount shown above it.
  useFocusEffect(
    useCallback(() => {
      if (!uid || !id) return;
      let cancelled = false;
      loadContributions(uid, id).then((list) => {
        if (!cancelled) setContributions(list);
      });
      return () => {
        cancelled = true;
      };
    }, [uid, id]),
  );

  if (!uid || profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  const goal = goals.find((g) => g.id === id);
  if (!goal) {
    return (
      <CenteredMessage title="Goal not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const percent = progressPercent(goal.savedMinor, goal.targetMinor);
  const done = goal.completedAt !== null;
  const remaining = remainingMinor(goal);

  function askDeleteGoal() {
    confirmDestructive(
      'Delete goal?',
      'The goal and its contribution history will be deleted. Account balances are not affected.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeGoal(uid as string, goal!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  function askRemove(c: Contribution) {
    if (!canRemoveContribution(goal!, c)) {
      setError('Removing this contribution would leave the goal with less than zero saved.');
      return;
    }
    confirmDestructive(
      'Delete contribution?',
      'The saved amount will be corrected. This cannot be undone.',
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeContribution(uid as string, goal!.id, c.id);
        setBusy(false);
        if (result.ok) setContributions(await loadContributions(uid as string, goal!.id));
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">{goal.name}</AppText>
      <View
        accessible
        accessibilityLabel={`${formatMinor(goal.savedMinor, currency)} saved of ${formatMinor(goal.targetMinor, currency)}, ${percent} percent${done ? ', completed' : ''}`}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.sm,
        }}
      >
        <AppText tone="secondary">{done ? 'Completed' : 'In progress'}</AppText>
        <AppText variant="display">{formatMinor(goal.savedMinor, currency)}</AppText>
        <ProgressBar
          percent={done ? 100 : Math.min(percent, 99)}
          accessibilityLabel={`${percent} percent saved`}
        />
        <AppText variant="caption" tone="secondary">
          {percent}% of {formatMinor(goal.targetMinor, currency)}
          {done ? '' : ` · ${formatMinor(remaining, currency)} to go`}
          {goal.targetDate ? ` · by ${formatDay(goal.targetDate)}` : ''}
          {goal.completedAt ? ` · reached ${formatDay(goal.completedAt)}` : ''}
        </AppText>
      </View>

      <Button
        title="Add or withdraw money"
        onPress={() => router.push(`/goals/contribute/${goal.id}`)}
      />

      <View style={{ gap: spacing.sm }}>
        <AppText variant="subtitle" bold>
          History
        </AppText>
        {contributions === null ? (
          <AppText tone="secondary">Loading history…</AppText>
        ) : contributions.length === 0 ? (
          <AppText tone="secondary">No contributions yet.</AppText>
        ) : (
          contributions.map((c) => (
            <ListRow
              key={c.id}
              title={`${c.direction === 'add' ? '+' : '−'}${formatMinor(c.amountMinor, currency)}`}
              subtitle={`${c.direction === 'add' ? 'Added' : 'Withdrawn'} · ${formatDay(c.date)}${c.note ? ` · ${c.note}` : ''}`}
              onPress={() => askRemove(c)}
              accessibilityHint="Asks to delete this contribution"
            />
          ))
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <AppText variant="subtitle" bold>
          Edit goal
        </AppText>
        <GoalForm
          key={`${goal.name}-${goal.targetMinor}-${goal.targetDate?.getTime() ?? 0}`}
          initial={{
            name: goal.name,
            target: minorToInputText(goal.targetMinor, currency),
            targetDate: goal.targetDate,
          }}
          showCancel={false}
          submitLabel="Save changes"
          currency={currency}
          onSubmit={(input) => saveGoal(uid, goal.id, currency, input)}
        />
        {error ? (
          <AppText tone="danger" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button
          title="Delete goal"
          variant="secondary"
          textColor={colors.danger}
          onPress={askDeleteGoal}
          disabled={busy}
        />
      </View>
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
