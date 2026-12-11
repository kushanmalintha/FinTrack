import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatMinor } from '@/domain/money';
import { periodLabel, type BudgetPeriod } from '@/domain/periods';
import type { PeriodTotals } from '@/domain/transactions';
import { radius, spacing, useTheme } from '@/theme';

type Props = { period: BudgetPeriod; totals: PeriodTotals | null; currency: string };

/** Income, expenses and net for the current budget period (FR-043). */
export function PeriodSummary({ period, totals, currency }: Props) {
  const { colors } = useTheme();
  const money = (minor: number) => formatMinor(minor, currency);
  const cell = (label: string, value: string, color?: string) => (
    <View style={{ flex: 1, gap: spacing.xs }}>
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
      <AppText bold style={color ? { color } : undefined}>
        {value}
      </AppText>
    </View>
  );
  return (
    <View
      accessible
      accessibilityLabel={
        totals
          ? `${periodLabel(period)}. Income ${money(totals.incomeMinor)}, expenses ${money(totals.expenseMinor)}, net ${money(totals.netMinor)}`
          : `${periodLabel(period)}. Loading`
      }
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <AppText tone="secondary">{periodLabel(period)}</AppText>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        {cell('Income', totals ? money(totals.incomeMinor) : '…', colors.income)}
        {cell('Expenses', totals ? money(totals.expenseMinor) : '…', colors.expense)}
        {cell('Net', totals ? money(totals.netMinor) : '…')}
      </View>
    </View>
  );
}
