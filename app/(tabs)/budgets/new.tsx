import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { OVERALL_BUDGET_ID } from '@/domain/budgets';
import { categoriesOfKind } from '@/domain/categories';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { submitBudget } from '@/features/budgets/actions';
import { useBudgets } from '@/features/budgets/budgets-context';
import { useCategories } from '@/features/categories/categories-context';

const OVERALL = '__overall__';

/** Adds a budget for an expense category, or the optional overall budget (FR-050, FR-054). */
export default function NewBudgetScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const profile = useProfile();
  const budgets = useBudgets();
  const categories = useCategories();
  const [choice, setChoice] = useState('');
  const [limit, setLimit] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  if (
    !user ||
    profile.status !== 'ready' ||
    budgets.status !== 'ready' ||
    categories.status !== 'ready'
  ) {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;
  const taken = new Set(budgets.budgets.map((b) => b.id));
  const options = [
    ...(taken.has(OVERALL_BUDGET_ID) ? [] : [{ value: OVERALL, label: 'Overall spending' }]),
    ...categoriesOfKind(categories.categories, 'expense')
      .filter((c) => !taken.has(c.id))
      .map((c) => ({ value: c.id, label: c.name })),
  ];

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const overall = choice === OVERALL;
    const result = await submitBudget(
      user!.uid,
      currency,
      { categoryId: overall ? null : choice || null, limit },
      { overall },
    );
    setBusy(false);
    if (result.ok) router.back();
    else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  return (
    <Screen>
      <AppText variant="title">Add budget</AppText>
      <AppText tone="secondary">
        A budget repeats every budget period. Spending is expenses minus refunds. You are alerted at
        80% and 100%.
      </AppText>
      {options.length === 0 ? (
        <AppText tone="secondary">Every expense category already has a budget.</AppText>
      ) : (
        <ChoiceChips
          label="Budget for"
          options={options}
          value={choice || null}
          onChange={setChoice}
          error={errors.categoryId}
        />
      )}
      <TextField
        label={`Limit per period (${currency})`}
        value={limit}
        onChangeText={setLimit}
        error={errors.limit}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button title="Save budget" onPress={submit} loading={busy} disabled={options.length === 0} />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
