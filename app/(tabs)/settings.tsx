import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Screen } from '@/components/Screen';
import { StartDayPicker } from '@/components/StartDayPicker';
import { CURRENCIES } from '@/domain/currencies';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import {
  changeBudgetStartDay,
  changeCurrency,
  isCurrencyLocked,
} from '@/features/settings/actions';

// Sample-data tools exist only in development builds: the require is removed from release
// bundles because `__DEV__` is a compile-time constant.
const DevTools: typeof import('@/dev/DevTools').DevTools | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/DevTools').DevTools
  : null;

/** A minimal settings screen. The full one (theme, profile, sign-out) arrives in M10. */
export default function SettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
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

      {DevTools ? (
        <DevTools uid={uid} accounts={accounts.accounts} categories={categories.categories} />
      ) : null}

      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
