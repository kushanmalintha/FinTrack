import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import type { AdjustmentEditInput } from '@/domain/transaction-form';
import { withDay, type AdjustmentDirection } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: AdjustmentEditInput;
  currency: string;
  onSubmit: (input: AdjustmentEditInput) => Promise<ActionResult>;
};

/** Edits an existing balance adjustment (FR-046, FR-041). The account cannot change. */
export function AdjustmentEditForm({ initial, currency, onSubmit }: Props) {
  const router = useRouter();
  const [amount, setAmount] = useState(initial.amount);
  const [direction, setDirection] = useState<AdjustmentDirection>(initial.direction);
  const [date, setDate] = useState<Date | null>(initial.date);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ amount, direction, date, note });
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
        label="Direction"
        options={[
          { value: 'increase', label: 'Increase' },
          { value: 'decrease', label: 'Decrease' },
        ]}
        value={direction}
        onChange={setDirection}
      />
      <TextField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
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
      <Button title="Save changes" onPress={submit} loading={busy} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </>
  );
}
