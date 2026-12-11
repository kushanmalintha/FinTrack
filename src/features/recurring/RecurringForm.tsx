import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormActions } from '@/components/FormActions';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import { activeAccounts, type Account } from '@/domain/accounts';
import { categoriesOfKind, type Category } from '@/domain/categories';
import { FREQUENCIES, type Frequency } from '@/domain/recurrence';
import type { RecurringFormInput } from '@/domain/recurring-form';
import { RECURRING_TYPES, type RecurringType } from '@/domain/recurring';
import { withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

const REMINDER_CHOICES = ['0', '1', '2', '3', '7'] as const;

type Props = {
  initial: RecurringFormInput;
  /** The type, frequency and start date cannot change after creation (FR-073). */
  locked: boolean;
  submitLabel: string;
  currency: string;
  accounts: readonly Account[];
  categories: readonly Category[];
  onSubmit: (input: RecurringFormInput) => Promise<ActionResult>;
  showCancel?: boolean;
};

/** Adds or edits a recurring income or expense rule (FR-070, FR-072). */
export function RecurringForm({
  initial,
  locked,
  submitLabel,
  currency,
  accounts,
  categories,
  onSubmit,
  showCancel = true,
}: Props) {
  const router = useRouter();
  const [type, setType] = useState<RecurringType>(initial.type);
  const [amount, setAmount] = useState(initial.amount);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [frequency, setFrequency] = useState<Frequency>(initial.frequency);
  const [startDate, setStartDate] = useState<Date | null>(initial.startDate);
  const [endDate, setEndDate] = useState<Date | null>(initial.endDate);
  const [reminderOn, setReminderOn] = useState(initial.reminderOn);
  const [reminderDays, setReminderDays] = useState(initial.reminderDays);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const accountOptions = accounts
    .filter((a) => !a.archived || a.id === accountId)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => ({ value: a.id, label: a.archived ? `${a.name} (archived)` : a.name }));
  const categoryOptions = categoriesOfKind(categories, type, { includeArchived: true })
    .filter((c) => !c.archived || c.id === categoryId)
    .map((c) => ({ value: c.id, label: c.archived ? `${c.name} (archived)` : c.name }));
  const reminderOptions = REMINDER_CHOICES.map((d) => ({
    value: d,
    label: d === '0' ? 'On the day' : d === '1' ? '1 day before' : `${d} days before`,
  }));
  // A saved value outside the quick choices (set elsewhere) stays selectable.
  if (!REMINDER_CHOICES.includes(String(reminderDays) as (typeof REMINDER_CHOICES)[number])) {
    reminderOptions.push({
      value: String(reminderDays) as never,
      label: `${reminderDays} days before`,
    });
  }

  function changeType(next: RecurringType) {
    setType(next);
    setCategoryId(''); // income and expense categories are different lists
    setErrors({});
  }

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({
      type,
      amount,
      accountId,
      categoryId,
      frequency,
      startDate,
      endDate,
      reminderOn,
      reminderDays,
    });
    setBusy(false);
    if (result.ok) {
      router.back();
    } else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  const hasAccounts = activeAccounts(accounts).length > 0;
  const label = (list: readonly { label: string }[], index: number) => list[index]?.label ?? '';

  return (
    <>
      {locked ? (
        <AppText tone="secondary">
          {RECURRING_TYPES.find((t) => t.type === type)?.label}, repeats{' '}
          {label(
            FREQUENCIES,
            FREQUENCIES.findIndex((f) => f.frequency === frequency),
          ).toLowerCase()}
          . These and the start date cannot change; delete the rule and add it again to change them.
        </AppText>
      ) : (
        <>
          <ChoiceChips
            label="Type"
            options={RECURRING_TYPES.map((t) => ({ value: t.type, label: t.label }))}
            value={type}
            onChange={changeType}
          />
          <ChoiceChips
            label="Repeats"
            options={FREQUENCIES.map((f) => ({ value: f.frequency, label: f.label }))}
            value={frequency}
            onChange={setFrequency}
          />
        </>
      )}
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
        label="Account"
        options={accountOptions}
        value={accountId || null}
        onChange={setAccountId}
        error={errors.accountId}
      />
      <ChoiceChips
        label="Category"
        options={categoryOptions}
        value={categoryId || null}
        onChange={setCategoryId}
        error={errors.categoryId}
      />
      {locked ? (
        <AppText tone="secondary">Starts on {startDate ? startDate.toDateString() : ''}</AppText>
      ) : (
        <DateField
          label="Start date"
          value={startDate}
          onChange={(day) => setStartDate((prev) => withDay(prev ?? new Date(), day))}
          error={errors.startDate}
        />
      )}
      <DateField
        label="End date (optional)"
        value={endDate}
        onChange={(day) => setEndDate(withDay(endDate ?? new Date(), day))}
        error={errors.endDate}
      />
      {endDate ? (
        <Button title="Clear end date" variant="text" onPress={() => setEndDate(null)} />
      ) : null}
      <ChoiceChips
        label="Reminder"
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
        value={reminderOn ? 'on' : 'off'}
        onChange={(v) => setReminderOn(v === 'on')}
      />
      {reminderOn ? (
        <ChoiceChips
          label="Remind me at 9:00"
          options={reminderOptions}
          value={String(reminderDays)}
          onChange={(v) => setReminderDays(Number(v))}
          error={errors.reminderDays}
        />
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
        disabled={!hasAccounts}
        showCancel={showCancel}
      />
    </>
  );
}
