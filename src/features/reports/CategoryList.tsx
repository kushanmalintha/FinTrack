import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { CategoryIcon } from '@/components/CategoryIcon';
import { formatMinor } from '@/domain/money';
import type { CategoryRow } from '@/domain/reports';
import { radius, spacing, useTheme } from '@/theme';

type Props = { rows: readonly CategoryRow[]; excessRefundsMinor: number; currency: string };

/** Every category with spending in the period: name, amount and share (FR-080). */
export function CategoryList({ rows, excessRefundsMinor, currency }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {rows.map((row) => (
        <View
          key={row.categoryId ?? 'other'}
          accessible
          accessibilityLabel={`${row.name}${row.archived ? ', archived' : ''}: ${formatMinor(row.spentMinor, currency)}, ${row.percent} percent`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: spacing.lg,
          }}
        >
          <CategoryIcon icon={row.icon} color={row.color} />
          <View style={{ flex: 1 }}>
            <AppText bold numberOfLines={1}>
              {row.name}
              {row.archived ? ' (archived)' : ''}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {row.percent}% of spending
            </AppText>
          </View>
          <AppText bold>{formatMinor(row.spentMinor, currency)}</AppText>
        </View>
      ))}
      {excessRefundsMinor < 0 ? (
        <AppText variant="caption" tone="secondary">
          Refunds beyond a category&apos;s spending: {formatMinor(excessRefundsMinor, currency)}
        </AppText>
      ) : null}
    </View>
  );
}
