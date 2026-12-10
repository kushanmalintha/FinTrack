import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { TextField } from '@/components/TextField';
import { ACCOUNT_TYPES, type AccountType } from '@/domain/accounts';
import type { AccountFormInput } from '@/domain/forms';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: AccountFormInput;
  submitLabel: string;
  currency: string;
  onSubmit: (input: AccountFormInput) => Promise<ActionResult>;
};

/** The fields shared by "add account" and "edit account" (FR-020). Goes back on success. */
export function AccountForm({ initial, submitLabel, currency, onSubmit }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [type, setType] = useState<AccountType | null>(initial.type);
  const [openingBalance, setOpeningBalance] = useState(initial.openingBalance);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({
      name,
      type: type as AccountType,
      openingBalance,
    });
    setBusy(false);
    if (result.ok) {
      router.back();
    } else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  return (
    <>
      <TextField label="Name" value={name} onChangeText={setName} error={errors.name} />
      <ChoiceChips
        label="Type"
        options={ACCOUNT_TYPES.map((t) => ({ value: t.type, label: t.label }))}
        value={type}
        onChange={setType}
        error={errors.type}
      />
      <TextField
        label={`Opening balance (${currency})`}
        value={openingBalance}
        onChangeText={setOpeningBalance}
        error={errors.openingBalance}
        placeholder="0.00"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <AppText variant="caption" tone="secondary">
        Use a minus sign for a negative balance, for example -500 for a card you owe on.
      </AppText>
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button title={submitLabel} onPress={submit} loading={busy} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </>
  );
}
