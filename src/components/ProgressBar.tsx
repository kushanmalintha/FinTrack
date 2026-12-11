import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

type Props = {
  /** Whole percent of the limit used. Values above 100 fill the bar. */
  percent: number;
  accessibilityLabel: string;
};

/** A thin bar that turns warning at 80% and danger at 100% (FR-051). Text always repeats it. */
export function ProgressBar({ percent, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const fill = percent >= 100 ? colors.danger : percent >= 80 ? colors.warning : colors.primary;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.min(100, percent) }}
      style={[styles.track, { backgroundColor: colors.surfaceSelected }]}
    >
      <View style={[styles.fill, { backgroundColor: fill, width: `${Math.min(100, percent)}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.md, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.md },
});
