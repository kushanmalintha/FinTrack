import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import type { ContributionFormInput } from '@/domain/goal-form';
import { CONTRIBUTION_DIRECTIONS, type ContributionDirection } from '@/domain/goals';
import { withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: ContributionFormInput;
  currency: string;
  onSubmit: (input: ContributionFormInput) => Promise<ActionResult>;
};

/** Adds money to a goal or withdraws it (FR-061). No account is involved (D-015). */
export function ContributionForm({ initial, currency, onSubmit }: Props) {
  const router = useRouter();
  const [direction, setDirection] = useState<ContributionDirection>(initial.direction);
  const [amount, setAmount] = useState(initial.amount);
  const [date, setDate] = useState<Date | null>(initial.date);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ direction, amount, date, note });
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
      <ChoiceChips
        label="Type"
        options={CONTRIBUTION_DIRECTIONS.map((d) => ({ value: d.direction, label: d.label }))}
        value={direction}
        onChange={setDirection}
      />
      <TextField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />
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
      <Button title="Save" onPress={submit} loading={busy} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </>
  );
}
