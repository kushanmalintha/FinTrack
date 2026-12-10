import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { FALLBACK_ICON, isCategoryIcon } from '@/domain/category-icons';
import { radius, useTheme, type CategoryColorKey } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  /** A category icon key (D-021). Unknown keys fall back to a neutral icon. */
  icon: string;
  /** A palette key; it resolves to a colour that suits the current theme. */
  color: CategoryColorKey;
  size?: number;
};

/** The category icon in the category's colour, shown wherever a category appears (FR-032). */
export function CategoryIcon({ icon, color, size = 24 }: Props) {
  const theme = useTheme();
  const tint = theme.category[color];
  const name = (isCategoryIcon(icon) ? icon : FALLBACK_ICON) as IconName;
  const box = size + 16;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: box,
        height: box,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surfaceSelected,
      }}
    >
      <MaterialCommunityIcons name={name} size={size} color={tint} />
    </View>
  );
}

/** A plain icon, for account types and buttons, in a theme text colour. */
export function PlainIcon({
  name,
  size = 24,
  tone = 'text',
}: {
  name: string;
  size?: number;
  tone?: 'text' | 'textSecondary' | 'primary';
}) {
  const theme = useTheme();
  return (
    <MaterialCommunityIcons
      name={name as IconName}
      size={size}
      color={theme.colors[tone]}
      accessible={false}
    />
  );
}
