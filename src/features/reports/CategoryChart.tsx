import { View } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';

import { AppText } from '@/components/AppText';
import { formatMinor } from '@/domain/money';
import type { CategoryRow } from '@/domain/reports';
import { radius, spacing, useTheme } from '@/theme';

type Props = {
  slices: readonly CategoryRow[];
  totalMinor: number;
  currency: string;
  label: string;
};

const RADIUS = 90;

/**
 * A donut of spending by category (FR-080). The list below it carries the same figures, so the
 * chart is hidden from screen readers and described by one summary label instead.
 */
export function CategoryChart({ slices, totalMinor, currency, label }: Props) {
  const { colors, category } = useTheme();
  const summary = `${label}. Spending ${formatMinor(totalMinor, currency)}. ${slices
    .map((s) => `${s.name} ${s.percent} percent`)
    .join(', ')}`;
  return (
    <View
      accessible
      accessibilityLabel={summary}
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        alignItems: 'center',
      }}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <PieChart
          donut
          data={slices.map((s) => ({ value: s.spentMinor, color: category[s.color] }))}
          radius={RADIUS}
          innerRadius={RADIUS * 0.62}
          innerCircleColor={colors.surface}
          isAnimated={false}
          centerLabelComponent={() => (
            <View style={{ alignItems: 'center', maxWidth: RADIUS }}>
              <AppText variant="caption" tone="secondary">
                Spent
              </AppText>
              <AppText bold numberOfLines={1} adjustsFontSizeToFit>
                {formatMinor(totalMinor, currency)}
              </AppText>
            </View>
          )}
        />
      </View>
    </View>
  );
}
