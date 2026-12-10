import { StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useTheme } from '@/theme';

export default function HomeScreen() {
  const theme = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>FinTrack</Text>
      <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
        Setup complete ({theme.name} theme)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  title: { fontSize: fontSize.display, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body, marginTop: spacing.sm },
});
