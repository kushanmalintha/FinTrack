import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatDay } from '@/components/DateField';
import { Screen } from '@/components/Screen';
import { ProgressBar } from '@/components/ProgressBar';
import { progressPercent, sortGoals, type Goal } from '@/domain/goals';
import { formatMinor } from '@/domain/money';
import { useProfile } from '@/features/auth/profile-context';
import { useGoals } from '@/features/goals/goals-context';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

/** The savings goals with progress (FR-062). */
export default function GoalsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const { status, goals, retry } = useGoals();

  if (profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  if (status === 'error') {
    return (
      <CenteredMessage title="Could not load your goals" message="Check your connection.">
        <Button title="Try again" onPress={retry} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;

  const row = (goal: Goal) => {
    const percent = progressPercent(goal.savedMinor, goal.targetMinor);
    const done = goal.completedAt !== null;
    const summary = `${formatMinor(goal.savedMinor, currency)} of ${formatMinor(goal.targetMinor, currency)}`;
    return (
      <Pressable
        key={goal.id}
        accessibilityRole="button"
        accessibilityLabel={`${goal.name}, ${summary}, ${percent} percent${done ? ', completed' : ''}`}
        accessibilityHint="Opens the goal"
        onPress={() => router.push(`/goals/${goal.id}`)}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
          minHeight: MIN_TOUCH_TARGET,
          opacity: done ? 0.8 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
          <AppText bold numberOfLines={1} style={{ flex: 1 }}>
            {goal.name}
          </AppText>
          <AppText tone="secondary">{done ? 'Completed' : `${percent}%`}</AppText>
        </View>
        <ProgressBar
          percent={done ? 100 : Math.min(percent, 99)}
          accessibilityLabel={`${percent} percent saved`}
        />
        <AppText variant="caption" tone="secondary">
          {summary}
          {goal.targetDate ? ` · by ${formatDay(goal.targetDate)}` : ''}
        </AppText>
      </Pressable>
    );
  };

  return (
    <Screen>
      <AppText variant="title">Savings goals</AppText>
      <AppText tone="secondary">
        Money in a goal is tracked here only. It does not change your account balances.
      </AppText>
      <Button title="Add goal" onPress={() => router.push('/goals/new')} />
      <View style={{ gap: spacing.sm }}>
        {goals.length === 0 ? (
          <AppText tone="secondary">No goals yet. Add one to start saving toward it.</AppText>
        ) : (
          sortGoals(goals).map(row)
        )}
      </View>
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
