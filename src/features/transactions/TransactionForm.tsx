import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/TextField';
import { activeAccounts, type Account } from '@/domain/accounts';
import { categoriesOfKind, type Category } from '@/domain/categories';
import {
  FORM_TRANSACTION_TYPES,
  type FormTransactionType,
  type TransactionFormInput,
} from '@/domain/transaction-form';
import { transactionTypeLabel, withDay } from '@/domain/transactions';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: TransactionFormInput;
  /** The type is chosen when adding and fixed when editing (rules: a type never changes). */
  typeLocked: boolean;
  /** An expense with refunds keeps its category, because the refunds copy it (I-6). */
  lockCategory?: boolean;
  submitLabel: string;
  currency: string;
  accounts: readonly Account[];
  categories: readonly Category[];
  onSubmit: (input: TransactionFormInput) => Promise<ActionResult>;
};

/** The fields shared by "add transaction" and "edit transaction" (FR-040, FR-044). */
export function TransactionForm({
  initial,
  typeLocked,
  lockCategory = false,
  submitLabel,
  currency,
  accounts,
  categories,
  onSubmit,
}: Props) {
  const router = useRouter();
  const [type, setType] = useState<FormTransactionType>(initial.type);
  const [amount, setAmount] = useState(initial.amount);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [toAccountId, setToAccountId] = useState(initial.toAccountId);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [date, setDate] = useState<Date | null>(initial.date);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  // Archived accounts and categories are hidden from pickers, except one already in use here.
  const pickable = (keepId: string) => accounts.filter((a) => !a.archived || a.id === keepId);
  const accountOptions = (keepId: string) =>
    pickable(keepId)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => ({ value: a.id, label: a.archived ? `${a.name} (archived)` : a.name }));
  const categoryOptions =
    type === 'transfer'
      ? []
      : categoriesOfKind(categories, type, { includeArchived: true })
          .filter((c) => !c.archived || c.id === categoryId)
          .map((c) => ({ value: c.id, label: c.archived ? `${c.name} (archived)` : c.name }));

  function changeType(next: FormTransactionType) {
    setType(next);
    setCategoryId(''); // income and expense categories are different lists
    setErrors({});
  }

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ type, amount, accountId, toAccountId, categoryId, date, note });
    setBusy(false);
    if (result.ok) {
      router.back();
    } else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  const hasAccounts = activeAccounts(accounts).length > 0;

  return (
    <>
      {typeLocked ? (
        <AppText tone="secondary">Type: {transactionTypeLabel(type)}</AppText>
      ) : (
        <ChoiceChips
          label="Type"
          options={FORM_TRANSACTION_TYPES.map((t) => ({ value: t.type, label: t.label }))}
          value={type}
          onChange={changeType}
        />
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
        label={type === 'transfer' ? 'From account' : 'Account'}
        options={accountOptions(accountId)}
        value={accountId || null}
        onChange={setAccountId}
        error={errors.accountId}
      />
      {type === 'transfer' ? (
        <ChoiceChips
          label="To account"
          options={accountOptions(toAccountId).filter((o) => o.value !== accountId)}
          value={toAccountId || null}
          onChange={setToAccountId}
          error={errors.toAccountId}
        />
      ) : (
        <ChoiceChips
          label="Category"
          disabled={lockCategory}
          options={categoryOptions}
          value={categoryId || null}
          onChange={setCategoryId}
          error={errors.categoryId}
        />
      )}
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
      <Button title={submitLabel} onPress={submit} loading={busy} disabled={!hasAccounts} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </>
  );
}
