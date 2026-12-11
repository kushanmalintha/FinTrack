import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormActions } from '@/components/FormActions';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import { GOAL_NAME_MAX, type GoalFormInput } from '@/domain/goal-form';
import { withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: GoalFormInput;
  submitLabel: string;
  currency: string;
  onSubmit: (input: GoalFormInput) => Promise<ActionResult>;
  /** Editing happens on the detail screen, so there is no Cancel button there. */
  showCancel?: boolean;
};

/** Adds or edits a savings goal (FR-060). */
export function GoalForm({ initial, submitLabel, currency, onSubmit, showCancel = true }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [target, setTarget] = useState(initial.target);
  const [targetDate, setTargetDate] = useState<Date | null>(initial.targetDate);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ name, target, targetDate });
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
      <TextField
        label="Goal name"
        value={name}
        onChangeText={setName}
        error={errors.name}
        maxLength={GOAL_NAME_MAX}
      />
      <TextField
        label={`Target amount (${currency})`}
        value={target}
        onChangeText={setTarget}
        error={errors.target}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <DateField
        label="Target date (optional)"
        value={targetDate}
        onChange={(day) => setTargetDate(withDay(targetDate ?? new Date(), day))}
        error={errors.targetDate}
      />
      {targetDate ? (
        <Button title="Clear target date" variant="text" onPress={() => setTargetDate(null)} />
      ) : null}
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <FormActions
        submitLabel={submitLabel}
        onSubmit={submit}
        loading={busy}
        showCancel={showCancel}
      />
    </>
  );
}
