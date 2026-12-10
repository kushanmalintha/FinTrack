/**
 * Light and dark theme tokens. Category colors are palette keys (D-021), so each
 * key resolves to a different value per theme and stays readable in dark mode.
 */

export type ThemeName = 'light' | 'dark';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceSelected: string;
  border: string;
  text: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  income: string;
  expense: string;
  warning: string;
  danger: string;
};

export const CATEGORY_COLOR_KEYS = [
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'indigo',
  'purple',
  'pink',
  'gray',
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

const lightColors: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F2F3F5',
  surfaceSelected: '#E3E5E9',
  border: '#D5D8DD',
  text: '#14171A',
  textSecondary: '#566069',
  primary: '#0B6BCB',
  onPrimary: '#FFFFFF',
  income: '#17803D',
  expense: '#C4321C',
  warning: '#9A6200',
  danger: '#B3261E',
};

const darkColors: ThemeColors = {
  background: '#0E1013',
  surface: '#1A1D21',
  surfaceSelected: '#262A30',
  border: '#343941',
  text: '#F1F3F5',
  textSecondary: '#A5ADB6',
  primary: '#6DB3F8',
  onPrimary: '#0E1013',
  income: '#5CD08A',
  expense: '#FF8F7A',
  warning: '#F2B84B',
  danger: '#FF9C94',
};

const lightCategory: Record<CategoryColorKey, string> = {
  red: '#C4321C',
  orange: '#C25A00',
  amber: '#9A6200',
  green: '#17803D',
  teal: '#0B7A75',
  blue: '#0B6BCB',
  indigo: '#4A55C4',
  purple: '#8B3FB8',
  pink: '#B8307A',
  gray: '#566069',
};

const darkCategory: Record<CategoryColorKey, string> = {
  red: '#FF8F7A',
  orange: '#FFAA5C',
  amber: '#F2B84B',
  green: '#5CD08A',
  teal: '#4FD1CB',
  blue: '#6DB3F8',
  indigo: '#9AA4FF',
  purple: '#CE9BF2',
  pink: '#F59BC8',
  gray: '#A5ADB6',
};

export type Theme = {
  name: ThemeName;
  colors: ThemeColors;
  category: Record<CategoryColorKey, string>;
};

export const themes: Record<ThemeName, Theme> = {
  light: { name: 'light', colors: lightColors, category: lightCategory },
  dark: { name: 'dark', colors: darkColors, category: darkCategory },
};

/** Spacing in dp. Touch targets must be at least MIN_TOUCH_TARGET (NFR-005). */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 } as const;

export const fontSize = { caption: 12, body: 16, subtitle: 18, title: 24, display: 32 } as const;

export const MIN_TOUCH_TARGET = 48;
