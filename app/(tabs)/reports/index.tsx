import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { PeriodStepper } from '@/components/PeriodStepper';
import { Screen } from '@/components/Screen';
import { currentPeriod, periodLabel, shiftPeriod } from '@/domain/periods';
import {
  categorySpending,
  chartSlices,
  trendFor,
  trendPeriods,
  trendRange,
} from '@/domain/reports';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { CategoryChart } from '@/features/reports/CategoryChart';
import { CategoryList } from '@/features/reports/CategoryList';
import { TrendChart } from '@/features/reports/TrendChart';
import { useRangeTransactions } from '@/features/reports/use-range-transactions';
import { usePeriodTransactions } from '@/features/transactions/use-period-transactions';
import { spacing } from '@/theme';

/** Spending by category for the selected period and income against expenses over six (FR-080 to FR-082). */
export default function ReportsScreen() {
  const router = useRouter();
  const profile = useProfile();
  const categories = useCategories();
  const [offset, setOffset] = useState(0);

  const startDay = profile.status === 'ready' ? profile.profile.budgetStartDay : 1;
  const period = useMemo(
    () => shiftPeriod(currentPeriod(new Date(), startDay), offset, startDay),
    [offset, startDay],
  );
  const periods = useMemo(() => trendPeriods(period, startDay), [period, startDay]);
  const range = useMemo(() => trendRange(periods), [periods]);

  const ready = profile.status === 'ready';
  const periodTx = usePeriodTransactions(
    ready ? period.start.getTime() : null,
    ready ? period.endExclusive.getTime() : null,
  );
  const trendTx = useRangeTransactions(
    ready ? range.start.getTime() : null,
    ready ? range.endExclusive.getTime() : null,
  );

  if (profile.status !== 'ready' || categories.status !== 'ready') {
    return <CenteredMessage loading />;
  }
  const { currency, currencyExponent } = profile.profile;

  const stepper = <PeriodStepper period={period} offset={offset} onChange={setOffset} />;

  const failed = periodTx.state.status === 'error' || trendTx.state.status === 'error';
  if (failed) {
    return (
      <Screen>
        <AppText variant="title">Reports</AppText>
        {stepper}
        <CenteredMessage title="Could not load your reports" message="Check your connection.">
          <Button
            title="Try again"
            onPress={() => {
              periodTx.retry();
              trendTx.retry();
            }}
          />
        </CenteredMessage>
      </Screen>
    );
  }

  const loading = periodTx.state.status !== 'ready' || trendTx.state.status !== 'ready';
  const spending =
    periodTx.state.status === 'ready'
      ? categorySpending(periodTx.state.data, categories.categories)
      : null;
  const points = trendTx.state.status === 'ready' ? trendFor(trendTx.state.data, periods) : null;
  const hasTrendData = !!points && points.some((p) => p.incomeMinor > 0 || p.expenseMinor > 0);

  return (
    <Screen>
      <AppText variant="title">Reports</AppText>
      {stepper}
      <AppText tone="secondary">
        Spending is net of refunds. Transfers, balance adjustments and loans are not included.
      </AppText>

      <View style={{ gap: spacing.md }}>
        <AppText variant="subtitle" bold>
          Spending by category
        </AppText>
        {loading && !spending ? (
          <AppText tone="secondary">Loading…</AppText>
        ) : spending && spending.rows.length > 0 ? (
          <>
            <CategoryChart
              slices={chartSlices(spending.rows)}
              totalMinor={spending.totalMinor}
              currency={currency}
              label={periodLabel(period)}
            />
            <CategoryList
              rows={spending.rows}
              excessRefundsMinor={spending.excessRefundsMinor}
              currency={currency}
            />
          </>
        ) : (
          <AppText tone="secondary">No spending in this period.</AppText>
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <AppText variant="subtitle" bold>
          Income and expenses
        </AppText>
        {!points ? (
          <AppText tone="secondary">Loading…</AppText>
        ) : hasTrendData ? (
          <TrendChart
            points={points}
            selectedIndex={points.length - 1}
            currency={currency}
            exponent={currencyExponent}
          />
        ) : (
          <AppText tone="secondary">No transactions in these six periods.</AppText>
        )}
      </View>
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
