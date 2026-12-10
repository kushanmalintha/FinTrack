import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  CATEGORY_COLOR_KEYS,
  MIN_TOUCH_TARGET,
  radius,
  spacing,
  useTheme,
  type CategoryColorKey,
} from '@/theme';

import { AppText } from './AppText';

type Props = {
  value: string;
  onChange: (color: CategoryColorKey) => void;
  error?: string;
};

/** Swatches for the category palette keys. Each key resolves per theme, so dark mode stays readable. */
export function ColorPicker({ value, onChange, error }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.wrapper}>
      <AppText variant="caption" tone="secondary" bold>
        Colour
      </AppText>
      <View style={styles.row}>
        {CATEGORY_COLOR_KEYS.map((key) => {
          const selected = key === value;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={key}
              accessibilityState={{ selected }}
              onPress={() => onChange(key)}
              style={[
                styles.swatch,
                {
                  backgroundColor: theme.category[key],
                  borderColor: selected ? theme.colors.text : 'transparent',
                },
              ]}
            >
              {selected ? (
                <MaterialCommunityIcons name="check" size={24} color={theme.colors.background} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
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
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
