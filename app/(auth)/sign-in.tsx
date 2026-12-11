import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { signIn } from '@/features/auth/actions';

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    const result = await signIn({ email, password });
    setBusy(false);
    // On success the root layout switches routes, so there is nothing more to do here.
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  return (
    <Screen center>
      <AppText variant="display">FinTrack</AppText>
      <AppText tone="secondary">Sign in to see your money.</AppText>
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
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button title="Sign in" onPress={submit} loading={busy} />
      <Button
        title="Forgot password?"
        variant="text"
        onPress={() => router.push('/reset-password')}
      />
      <Button
        title="Create an account"
        variant="secondary"
        onPress={() => router.push('/sign-up')}
      />
    </Screen>
  );
}
