import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { requestPasswordReset } from '@/features/auth/actions';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await requestPasswordReset({ email });
    setBusy(false);
    if (result.ok) {
      setSent(true);
    } else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  return (
    <Screen center>
      <AppText variant="title">Reset your password</AppText>
      {sent ? (
        <AppText accessibilityLiveRegion="polite">
          If an account exists for that email, a reset link is on its way. Check your inbox and your
          spam folder.
        </AppText>
      ) : (
        <>
          <AppText tone="secondary">
            Enter your email and we will send you a link to choose a new password.
          </AppText>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            textContentType="emailAddress"
            onSubmitEditing={submit}
          />
          {formError ? (
            <AppText tone="danger" accessibilityLiveRegion="polite">
              {formError}
            </AppText>
          ) : null}
          <Button title="Send reset link" onPress={submit} loading={busy} />
        </>
      )}
      <Button title="Back to sign in" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
