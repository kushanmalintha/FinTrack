import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { FormActions } from '@/components/FormActions';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { confirmDestructive } from '@/lib/confirm';
import { deleteAccount } from '@/features/settings/actions';
import { useRouter } from 'expo-router';

/** Permanently deletes the account and all its data (FR-005). Asks for the password first. */
export default function DeleteAccountScreen() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [progress, setProgress] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(undefined);
    setPasswordError(undefined);
    setProgress('Deleting your data…');
    const result = await deleteAccount(password, (done, total) =>
      setProgress(`Deleting your data… ${done} of ${total}`),
    );
    setBusy(false);
    setProgress(undefined);
    if (result.ok) return; // the user is gone, so the app moves to the sign-in screen by itself
    setPasswordError(result.fieldErrors?.password);
    setError(result.error);
  }

  function ask() {
    confirmDestructive(
      'Delete your account?',
      'All your accounts, transactions, budgets, goals, loans and recurring rules will be permanently deleted. This cannot be undone.',
      'Delete everything',
      () => void run(),
    );
  }

  return (
    <Screen>
      <AppText variant="title">Delete account</AppText>
      <AppText>
        This permanently deletes your account and every record you have saved. Enter your password
        to confirm it is you.
      </AppText>
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={passwordError}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      {progress ? (
        <AppText tone="secondary" accessibilityLiveRegion="polite">
          {progress}
        </AppText>
      ) : null}
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <FormActions
        submitLabel="Delete"
        onSubmit={ask}
        loading={busy}
        disabled={password === ''}
        onCancel={() => router.back()}
      />
    </Screen>
  );
}
