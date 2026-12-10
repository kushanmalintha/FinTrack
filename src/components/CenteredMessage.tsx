import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = { title?: string; message?: string; loading?: boolean; children?: ReactNode };

/** Full-screen loading or status message with optional actions underneath. */
export function CenteredMessage({ title, message, loading, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {loading ? <ActivityIndicator size="large" color={colors.primary} /> : null}
      {title ? (
        <AppText variant="subtitle" bold style={styles.text}>
          {title}
        </AppText>
      ) : null}
      {message ? (
        <AppText tone="secondary" style={styles.text}>
          {message}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  text: { textAlign: 'center' },
});
