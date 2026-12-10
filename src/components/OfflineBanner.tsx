import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/lib/connectivity';
import { spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

/** Persistent banner shown whenever the device is offline (FR-100, D-007). */
export function OfflineBanner() {
  const online = useIsOnline();
  const { colors } = useTheme();
  if (online) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.warning }]}
    >
      <AppText variant="caption" bold style={{ color: colors.onPrimary }}>
        You are offline. Changes cannot be saved until you reconnect.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
});
