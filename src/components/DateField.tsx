import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  error?: string;
};

export function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** A date row that opens the system date dialog (Expo Go bundles the picker). */
export function DateField({ label, value, onChange, error }: Props) {
  const { colors } = useTheme();

  function open() {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: value ?? new Date(),
      mode: 'date',
      onValueChange: (_event, date) => onChange(date),
    });
  }

  return (
    <View style={styles.wrapper}>
      <AppText variant="caption" tone="secondary" bold>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDay(value) : 'not set'}`}
        accessibilityHint="Opens the date picker"
        onPress={open}
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        ]}
      >
        <AppText>{value ? formatDay(value) : 'Choose a date'}</AppText>
      </Pressable>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  field: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
