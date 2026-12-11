import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { StartDayPicker } from '@/components/StartDayPicker';
import { CURRENCIES } from '@/domain/currencies';
import { signOut } from '@/features/auth/actions';
import { useAuth } from '@/features/auth/auth-context';
import { completeOnboarding } from '@/features/onboarding/actions';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/theme';

export default function CurrencyScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const [startDay, setStartDay] = useState(1);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!user) return;
    setBusy(true);
    setError(undefined);
    const result = await completeOnboarding(user, selected, startDay);
    setBusy(false);
    // On success the profile listener fires and the root layout opens the app.
    if (!result.ok) setError(result.error);
  }

  return (
    <Screen center>
      <AppText variant="title">Choose your currency</AppText>
      <AppText tone="secondary">
        All your amounts use this currency. It cannot be changed once you have added a transaction.
      </AppText>
      <View style={styles.list}>
        {CURRENCIES.map((currency) => {
          const isSelected = selected === currency.code;
          return (
            <Pressable
              key={currency.code}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${currency.name}, ${currency.code}`}
              onPress={() => setSelected(currency.code)}
              style={[
                styles.row,
                {
                  backgroundColor: isSelected ? colors.surfaceSelected : colors.surface,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
            >
              <AppText bold>{currency.code}</AppText>
              <AppText tone="secondary">{currency.name}</AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="subtitle" bold>
        Budget start day
      </AppText>
      <AppText tone="secondary">
        Your budget period starts on this day each month. Choose 1 to follow the calendar month. You
        can change it later in Settings.
      </AppText>
      <StartDayPicker value={startDay} onChange={setStartDay} />
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button title="Continue" onPress={submit} loading={busy} disabled={!selected} />
      <Button title="Sign out" variant="text" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
