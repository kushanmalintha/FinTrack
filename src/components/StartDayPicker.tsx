import { Pressable, StyleSheet, View } from 'react-native';

import { MAX_START_DAY, MIN_START_DAY } from '@/domain/periods';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

const DAYS = Array.from({ length: MAX_START_DAY - MIN_START_DAY + 1 }, (_, i) => i + MIN_START_DAY);

type Props = { value: number; onChange: (day: number) => void; disabled?: boolean };

/** Picks the budget start day, 1 to 28 (FR-013, D-018). */
export function StartDayPicker({ value, onChange, disabled }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {DAYS.map((day) => {
        const selected = day === value;
        return (
          <Pressable
            key={day}
            accessibilityRole="radio"
            accessibilityLabel={`Day ${day}`}
            accessibilityState={{ selected, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => onChange(day)}
            style={[
              styles.cell,
              {
                backgroundColor: selected ? colors.primary : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <AppText bold style={{ color: selected ? colors.onPrimary : colors.text }}>
              {day}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
