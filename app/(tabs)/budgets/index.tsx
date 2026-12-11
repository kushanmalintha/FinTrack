import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CategoryIcon, PlainIcon } from '@/components/CategoryIcon';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { budgetProgress, OVERALL_BUDGET_ID, type Budget } from '@/domain/budgets';
import { formatMinor } from '@/domain/money';
import { currentPeriod, periodLabel } from '@/domain/periods';
import { periodTotals, spentByCategory } from '@/domain/transactions';
import { useProfile } from '@/features/auth/profile-context';
import { useBudgets } from '@/features/budgets/budgets-context';
import { useCategories } from '@/features/categories/categories-context';
import { usePeriodTransactions } from '@/features/transactions/use-period-transactions';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

/** Budgets for the current budget period: spent, limit, remaining and percent (FR-051). */
export default function BudgetsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const budgets = useBudgets();
  const categories = useCategories();
  const startDay = profile.status === 'ready' ? profile.profile.budgetStartDay : 1;
  const period = useMemo(() => currentPeriod(new Date(), startDay), [startDay]);
  const periodTx = usePeriodTransactions(
    profile.status === 'ready' ? period.start.getTime() : null,
    profile.status === 'ready' ? period.endExclusive.getTime() : null,
  );

  if (
    profile.status !== 'ready' ||
    budgets.status === 'loading' ||
    budgets.status === 'idle' ||
    categories.status !== 'ready' ||
    periodTx.state.status === 'loading' ||
    periodTx.state.status === 'idle'
  ) {
    return <CenteredMessage loading />;
  }
  if (budgets.status !== 'ready' || periodTx.state.status !== 'ready') {
    return (
      <CenteredMessage title="Could not load your budgets" message="Check your connection.">
        <Button
          title="Try again"
          onPress={() => {
            budgets.retry();
            periodTx.retry();
          }}
        />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const transactions = periodTx.state.data;
  const byCategory = spentByCategory(transactions);
  const overallSpent = periodTotals(transactions).expenseMinor;

  const overall = budgets.budgets.find((b) => b.id === OVERALL_BUDGET_ID);
  const categoryBudgets = budgets.budgets
    .filter((b) => b.id !== OVERALL_BUDGET_ID)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  function nameOf(budget: Budget): string {
    return (
      categories.categories.find((c) => c.id === budget.categoryId)?.name ?? 'Unknown category'
    );
  }

  const row = (budget: Budget) => {
    const isOverall = budget.id === OVERALL_BUDGET_ID;
    const category = categories.categories.find((c) => c.id === budget.categoryId);
    const spent = isOverall ? overallSpent : (byCategory[budget.categoryId as string] ?? 0);
    const progress = budgetProgress(budget.limitMinor, spent);
    const title = isOverall
      ? 'Overall spending'
      : `${nameOf(budget)}${category?.archived ? ' (archived)' : ''}`;
    const summary = `${formatMinor(spent, currency)} of ${formatMinor(budget.limitMinor, currency)}`;
    const remaining = progress.over
      ? `${formatMinor(-progress.remainingMinor, currency)} over`
      : `${formatMinor(progress.remainingMinor, currency)} left`;
    return (
      <Pressable
        key={budget.id}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${summary}, ${remaining}, ${progress.percentUsed} percent used`}
        accessibilityHint="Opens the budget to change or remove it"
        onPress={() => router.push(`/budgets/${budget.id}`)}
        style={{
          minHeight: MIN_TOUCH_TARGET,
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          {isOverall ? (
            <PlainIcon name="wallet-outline" tone="textSecondary" />
          ) : (
            <CategoryIcon icon={category?.icon ?? ''} color={category?.color ?? 'gray'} />
          )}
          <AppText bold style={{ flex: 1 }}>
            {title}
          </AppText>
          <AppText bold>{progress.percentUsed}%</AppText>
        </View>
        <ProgressBar percent={progress.percentUsed} accessibilityLabel={`${title} progress`} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText variant="caption" tone="secondary">
            {summary}
          </AppText>
          <AppText variant="caption" tone={progress.over ? 'danger' : 'secondary'}>
            {remaining}
          </AppText>
        </View>
      </Pressable>
    );
  };

  return (
    <Screen>
      <AppText variant="title">Budgets</AppText>
      <AppText tone="secondary">{periodLabel(period)}</AppText>
      {overall ? row(overall) : null}
      {categoryBudgets.map(row)}
      {!overall && categoryBudgets.length === 0 ? (
        <AppText tone="secondary">
          No budgets yet. Set a limit for a category to see how much you have left this period.
        </AppText>
      ) : null}
      <Button title="Add budget" onPress={() => router.push('/budgets/new')} />
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
