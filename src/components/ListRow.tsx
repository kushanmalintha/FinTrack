import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: string;
  /** Colour for the trailing value, for example the theme income or expense colour. */
  rightColor?: string;
  /** Dim the row, for archived items. */
  muted?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
};

/** A tappable list row with an optional leading icon and trailing value. At least 48dp tall. */
export function ListRow({
  title,
  subtitle,
  left,
  right,
  rightColor,
  muted,
  onPress,
  accessibilityHint,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={accessibilityHint}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, opacity: muted ? 0.6 : pressed ? 0.8 : 1 },
      ]}
    >
      {left}
      <View style={styles.text}>
        <AppText bold numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right ? (
        <AppText bold style={rightColor ? { color: rightColor } : undefined}>
          {right}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  text: { flex: 1 },
});
