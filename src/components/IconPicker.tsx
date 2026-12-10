import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORY_ICONS } from '@/domain/category-icons';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme, type CategoryColorKey } from '@/theme';

import { AppText } from './AppText';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  value: string;
  onChange: (icon: string) => void;
  /** Used to tint the icons so the user sees the final look. */
  color: CategoryColorKey;
  error?: string;
};

/** A grid of the built-in category icons (D-021). Every cell is at least 48dp (NFR-005). */
export function IconPicker({ value, onChange, color, error }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.wrapper}>
      <AppText variant="caption" tone="secondary" bold>
        Icon
      </AppText>
      <View style={styles.grid}>
        {CATEGORY_ICONS.map((icon) => {
          const selected = icon === value;
          return (
            <Pressable
              key={icon}
              accessibilityRole="radio"
              accessibilityLabel={icon.replace(/-/g, ' ')}
              accessibilityState={{ selected }}
              onPress={() => onChange(icon)}
              style={[
                styles.cell,
                {
                  backgroundColor: selected ? theme.colors.surfaceSelected : theme.colors.surface,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={icon as IconName}
                size={26}
                color={selected ? theme.category[color] : theme.colors.textSecondary}
              />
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
