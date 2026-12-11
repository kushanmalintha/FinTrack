import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormActions } from '@/components/FormActions';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import type { Account } from '@/domain/accounts';
import type { LoanFormInput } from '@/domain/loan-form';
import { LOAN_KINDS, type LoanKind } from '@/domain/loans';
import { withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: LoanFormInput;
  /** The kind is chosen when adding and fixed when editing (the balance direction depends on it). */
  kindLocked: boolean;
  submitLabel: string;
  currency: string;
  accounts: readonly Account[];
  onSubmit: (input: LoanFormInput) => Promise<ActionResult>;
  /** Editing happens on the detail screen, so there is no Cancel button there. */
  showCancel?: boolean;
};

/** Adds or edits a loan (FR-110). */
export function LoanForm({
  initial,
  kindLocked,
  submitLabel,
  currency,
  accounts,
  onSubmit,
  showCancel = true,
}: Props) {
  const router = useRouter();
  const [kind, setKind] = useState<LoanKind>(initial.kind);
  const [counterparty, setCounterparty] = useState(initial.counterparty);
  const [amount, setAmount] = useState(initial.amount);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [date, setDate] = useState<Date | null>(initial.date);
  const [dueDate, setDueDate] = useState<Date | null>(initial.dueDate);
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
    const result = await onSubmit({
      kind,
      counterparty,
      amount,
      accountId,
      date,
      dueDate,
      note,
    });
    setBusy(false);
    if (result.ok) {
      router.back();
    } else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  const hasAccounts = accounts.some((a) => !a.archived);

  return (
    <>
      {kindLocked ? (
        <AppText tone="secondary">
          {LOAN_KINDS.find((k) => k.kind === kind)?.label}. The kind cannot change.
        </AppText>
      ) : (
        <ChoiceChips
          label="Type"
          options={LOAN_KINDS.map((k) => ({ value: k.kind, label: k.label }))}
          value={kind}
          onChange={setKind}
        />
      )}
      <TextField
        label={kind === 'lent' ? 'Lent to' : 'Borrowed from'}
        value={counterparty}
        onChangeText={setCounterparty}
        error={errors.counterparty}
        maxLength={80}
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
      {!hasAccounts ? (
        <AppText tone="danger">Add an account first, from the home screen.</AppText>
      ) : null}
      <ChoiceChips
        label={kind === 'lent' ? 'Paid from account' : 'Received into account'}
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
      <DateField
        label="Due date (optional)"
        value={dueDate}
        onChange={(day) => setDueDate(withDay(dueDate ?? new Date(), day))}
        error={errors.dueDate}
      />
      {dueDate ? (
        <Button title="Clear due date" variant="text" onPress={() => setDueDate(null)} />
      ) : null}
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
      <FormActions
        submitLabel={submitLabel}
        onSubmit={submit}
        loading={busy}
        disabled={!hasAccounts}
        showCancel={showCancel}
      />
    </>
  );
}
