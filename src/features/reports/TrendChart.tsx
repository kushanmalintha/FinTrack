import { useWindowDimensions, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { AppText } from '@/components/AppText';
import { formatMinor } from '@/domain/money';
import type { TrendPoint } from '@/domain/reports';
import { radius, spacing, useTheme } from '@/theme';

type Props = {
  points: readonly TrendPoint[];
  /** Index of the selected period; its bars are drawn at full strength. */
  selectedIndex: number;
  currency: string;
  exponent: number;
};

const BAR_WIDTH = 14;
const PAIR_GAP = 3;
const Y_LABEL_WIDTH = 40;
// Screen padding, the card's padding and the y axis labels.
const SIDE_ALLOWANCE = spacing.lg * 4 + Y_LABEL_WIDTH;

/** "1.2k" for the y axis labels. */
function compact(label: string): string {
  const n = Number(label);
  if (!Number.isFinite(n)) return label;
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 10_000) return `${Math.round(n / 1000)}k`;
  if (abs >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

/**
 * Income against expenses for six budget periods, the selected one highlighted (FR-081). A table
 * of the same figures sits under the chart, so nothing depends on colour or on seeing the bars.
 */
export function TrendChart({ points, selectedIndex, currency, exponent }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const scale = 10 ** exponent;
  const groupWidth = BAR_WIDTH * 2 + PAIR_GAP;
  const gap = Math.max(
    8,
    Math.floor((width - SIDE_ALLOWANCE - points.length * groupWidth) / points.length),
  );
  const dim = (color: string, index: number) => (index === selectedIndex ? color : `${color}66`);
  const labelStyle = { color: colors.textSecondary, fontSize: 11 };

  const data = points.flatMap((p, i) => [
    {
      value: p.incomeMinor / scale,
      frontColor: dim(colors.income, i),
      label: p.label,
      spacing: PAIR_GAP,
      labelWidth: groupWidth + gap,
      labelTextStyle: {
        ...labelStyle,
        fontWeight: i === selectedIndex ? ('700' as const) : ('400' as const),
      },
    },
    { value: p.expenseMinor / scale, frontColor: dim(colors.expense, i), spacing: gap },
  ]);

  const summary = points
    .map(
      (p) =>
        `${p.label}: income ${formatMinor(p.incomeMinor, currency)}, expenses ${formatMinor(p.expenseMinor, currency)}`,
    )
    .join('. ');
  const legend = (color: string, text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      <AppText variant="caption" tone="secondary">
        {text}
      </AppText>
    </View>
  );

  return (
    <View
      accessible
      accessibilityLabel={`Income and expenses for the last six periods. ${summary}`}
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <View style={{ flexDirection: 'row', gap: spacing.lg }}>
        {legend(colors.income, 'Income')}
        {legend(colors.expense, 'Expenses')}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <BarChart
          data={data}
          barWidth={BAR_WIDTH}
          barBorderRadius={3}
          initialSpacing={gap / 2}
          endSpacing={0}
          disableScroll
          isAnimated={false}
          noOfSections={4}
          yAxisLabelWidth={Y_LABEL_WIDTH}
          yAxisTextStyle={labelStyle}
          formatYLabel={compact}
          yAxisColor={colors.border}
          xAxisColor={colors.border}
          rulesColor={colors.border}
          backgroundColor={colors.surface}
          height={170}
        />
      </View>
      <View style={{ gap: spacing.xs }}>
        {points.map((p, i) => (
          <View key={p.periodKey} style={{ flexDirection: 'row', gap: spacing.md }}>
            <AppText
              variant="caption"
              bold={i === selectedIndex}
              tone={i === selectedIndex ? undefined : 'secondary'}
              style={{ minWidth: 52 }}
            >
              {p.label}
            </AppText>
            <AppText variant="caption" style={{ flex: 1, color: colors.income }}>
              {formatMinor(p.incomeMinor, currency)}
            </AppText>
            <AppText variant="caption" style={{ flex: 1, color: colors.expense }}>
              {formatMinor(p.expenseMinor, currency)}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}
