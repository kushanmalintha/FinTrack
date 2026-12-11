import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import type { Account } from '@/domain/accounts';
import type { RefundFormInput } from '@/domain/transaction-form';
import { withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: RefundFormInput;
  submitLabel: string;
  currency: string;
  accounts: readonly Account[];
  /** Wording differs for loan repayments, which reuse this form. */
  amountLabel?: string;
  accountLabel?: string;
  onSubmit: (input: RefundFormInput) => Promise<ActionResult>;
};

/** Amount, account, date and note of a refund (FR-047) or loan repayment (FR-111). */
export function RefundForm({
  initial,
  submitLabel,
  currency,
  accounts,
  amountLabel = 'Refund amount',
  accountLabel = 'Money returned to',
  onSubmit,
}: Props) {
  const router = useRouter();
  const [amount, setAmount] = useState(initial.amount);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [date, setDate] = useState<Date | null>(initial.date);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const accountOptions = accounts
    .filter((a) => !a.archived || a.id === accountId)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => ({ value: a.id, label: a.archived ? `${a.name} (archived)` : a.name }));

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ amount, accountId, date, note });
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
        label={`${amountLabel} (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ChoiceChips
        label={accountLabel}
        options={accountOptions}
        value={accountId || null}
        onChange={setAccountId}
        error={errors.accountId}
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
      <Button title={submitLabel} onPress={submit} loading={busy} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </>
  );
}
