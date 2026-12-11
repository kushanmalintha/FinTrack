import { Text, type TextProps } from 'react-native';

import { fontSize, useTheme } from '@/theme';

type Variant = 'display' | 'title' | 'subtitle' | 'body' | 'caption';
type Tone = 'default' | 'secondary' | 'danger' | 'primary';

type Props = TextProps & { variant?: Variant; tone?: Tone; bold?: boolean };

/** Themed text. Uses theme tokens only, never raw colors (FR-090). */
export function AppText({ variant = 'body', tone = 'default', bold, style, ...rest }: Props) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    danger: colors.danger,
    primary: colors.primary,
  }[tone];
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'subtitle' ? 'header' : undefined}
      {...rest}
      style={[
        { color, fontSize: fontSize[variant] },
        (bold || variant === 'display' || variant === 'title') && { fontWeight: '700' },
        style,
      ]}
    />
  );
}
