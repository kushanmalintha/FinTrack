import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Screen } from '@/components/Screen';
import { StartDayPicker } from '@/components/StartDayPicker';
import { TextField } from '@/components/TextField';
import { CURRENCIES } from '@/domain/currencies';
import type { ThemePreference } from '@/domain/profile';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import {
  changeBudgetStartDay,
  changeCurrency,
  changeDisplayName,
  changeThemePreference,
  isCurrencyLocked,
} from '@/features/settings/actions';
import { useTheme } from '@/theme';

/** Profile (FR-091), appearance (FR-090), budget period, currency and account deletion (FR-005). */
export default function SettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const profile = useProfile();
  const { colors } = useTheme();
  const accounts = useAccounts();
  const [name, setName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>();
  const [startDay, setStartDay] = useState<number | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>();
  const [busy, setBusy] = useState(false);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    isCurrencyLocked(uid).then((value) => {
      if (!cancelled) setLocked(value);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  if (!uid || profile.status !== 'ready' || accounts.status !== 'ready' || locked === null) {
    return <CenteredMessage loading />;
  }
  const saved = profile.profile;
  const nameValue = name ?? saved.displayName;
  const day = startDay ?? saved.budgetStartDay;
  const code = currency ?? saved.currency;

  async function run(job: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusy(true);
    setMessage(undefined);
    const result = await job();
    setBusy(false);
    setMessage(
      result.ok ? { text: success, error: false } : { text: result.error ?? '', error: true },
    );
  }

  return (
    <Screen>
      <AppText variant="title">Settings</AppText>

      <AppText variant="subtitle" bold>
        Profile
      </AppText>
      <TextField
        label="Display name"
        value={nameValue}
        onChangeText={(v) => {
          setName(v);
          setNameError(undefined);
        }}
        error={nameError}
        maxLength={50}
        autoCapitalize="words"
      />
      <AppText tone="secondary">Currency: {saved.currency}</AppText>
      <Button
        title="Save name"
        loading={busy}
        disabled={nameValue.trim() === saved.displayName}
        onPress={async () => {
          setBusy(true);
          setMessage(undefined);
          const result = await changeDisplayName(uid, nameValue);
          setBusy(false);
          if (result.ok) {
            setName(null);
            setMessage({ text: 'Name saved.', error: false });
          } else if (result.fieldErrors?.displayName) {
            setNameError(result.fieldErrors.displayName);
          } else {
            setMessage({ text: result.error ?? '', error: true });
          }
        }}
      />

      <AppText variant="subtitle" bold>
        Appearance
      </AppText>
      <ChoiceChips<ThemePreference>
        label="Theme"
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        value={saved.themePreference}
        disabled={busy}
        onChange={(pref) => run(() => changeThemePreference(uid, pref), 'Theme saved.')}
      />

      <AppText variant="subtitle" bold>
        Budget period
      </AppText>
      <AppText tone="secondary">
        Your budget period starts on this day each month. Existing transactions are regrouped
        automatically.
      </AppText>
      <StartDayPicker value={day} onChange={setStartDay} disabled={busy} />
      <Button
        title="Save start day"
        loading={busy}
        disabled={day === saved.budgetStartDay}
        onPress={() => run(() => changeBudgetStartDay(uid, day), 'Start day saved.')}
      />

      <AppText variant="subtitle" bold>
        Currency
      </AppText>
      {locked ? (
        <AppText tone="secondary">
          Your currency is {saved.currency}. It cannot be changed because you have added
          transactions.
        </AppText>
      ) : (
        <>
          <AppText tone="secondary">
            You can change the currency until you add your first transaction.
          </AppText>
          <ChoiceChips
            label="Currency"
            options={CURRENCIES.map((c) => ({ value: c.code, label: c.code }))}
            value={code}
            onChange={setCurrency}
            disabled={busy}
          />
          <Button
            title="Save currency"
            loading={busy}
            disabled={code === saved.currency}
            onPress={() =>
              run(
                () =>
                  changeCurrency(uid, code, {
                    exponent: saved.currencyExponent,
                    accountCount: accounts.accounts.length,
                  }),
                'Currency saved.',
              )
            }
          />
        </>
      )}

      {message ? (
        <AppText tone={message.error ? 'danger' : 'default'} accessibilityLiveRegion="polite">
          {message.text}
        </AppText>
      ) : null}

      <AppText variant="subtitle" bold>
        Account
      </AppText>
      <AppText tone="secondary">
        Permanently delete your account and all your data. This cannot be undone.
      </AppText>
      <Button
        title="Delete account"
        variant="secondary"
        textColor={colors.danger}
        onPress={() => router.push('/delete-account')}
      />
    </Screen>
  );
}
