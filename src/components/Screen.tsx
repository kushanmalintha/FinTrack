import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

import { Fab } from './Fab';

/**
 * Standard screen: scrolls from the top, avoids the keyboard and respects the safe area. The root layout
 * applies the top inset once (so the offline banner sits flush), so it is left out here.
 */
export function Screen({
  children,
  fab,
  center,
}: {
  children: ReactNode;
  /** A floating add button, with room left under the content so it never covers the last row. */
  fab?: { label: string; onPress: () => void };
  /** Centre the content vertically, for short sign-in style screens. */
  center?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            center ? styles.center : null,
            fab ? styles.withFab : null,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {fab ? <Fab label={fab.label} onPress={fab.onPress} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.xl, gap: spacing.lg },
  center: { justifyContent: 'center' },
  withFab: { paddingBottom: 96 },
});
