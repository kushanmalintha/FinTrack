import { useColorScheme } from 'react-native';

import { themes, type Theme } from './tokens';

/** Returns the theme that matches the system color scheme. A user override comes in M10 (FR-090). */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? themes.dark : themes.light;
}
