import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { DateField } from '@/components/DateField';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { adjustmentFor } from '@/domain/adjustment';
import { formatMinor, minorToInputText, parseSignedAmountToMinor } from '@/domain/money';
import { withDay } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { adjustBalance } from '@/features/transactions/actions';

/** "Set the real balance": records an adjustment for the difference (FR-046). */
export default function AdjustBalanceScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const { status, accounts } = useAccounts();
  const [actual, setActual] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(new Date());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  if (!user || profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  const account = accounts.find((a) => a.id === id);
  if (!account) {
    return (
      <CenteredMessage title="Account not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const text = actual ?? minorToInputText(account.balanceMinor, currency);
  const parsed = parseSignedAmountToMinor(text, currency);
  const preview = parsed === null ? null : adjustmentFor(account.balanceMinor, parsed);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await adjustBalance(user!.uid, account!.id, currency, {
      actualBalance: text,
      date,
      note,
    });
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    } else if (result.unchanged) {
      setFormError('The balance already matches. Nothing was recorded.');
    } else {
      router.back();
    }
  }

  return (
    <Screen>
      <AppText variant="title">Adjust balance</AppText>
      <AppText tone="secondary">
        {account.name} is currently {formatMinor(account.balanceMinor, currency)}. Enter the real
        balance and the app records the difference as an adjustment. It does not count as income or
        spending.
      </AppText>
      <TextField
        label={`Actual balance (${currency})`}
        value={text}
        onChangeText={setActual}
        error={errors.actualBalance}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {preview ? (
        <AppText accessibilityLiveRegion="polite">
          {preview.direction === 'increase' ? 'Increase' : 'Decrease'} of{' '}
          {formatMinor(preview.amountMinor, currency)}
        </AppText>
      ) : parsed !== null ? (
        <AppText tone="secondary" accessibilityLiveRegion="polite">
          Already matches
        </AppText>
      ) : null}
      <DateField
        label="Date"
        value={date}
        onChange={(day) => setDate((prev) => withDay(prev ?? new Date(), day))}
        error={errors.date}
      />
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        error={errors.note}
        maxLength={200}
      />
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button title="Record adjustment" onPress={submit} loading={busy} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
