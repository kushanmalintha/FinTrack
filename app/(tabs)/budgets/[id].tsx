import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { OVERALL_BUDGET_ID } from '@/domain/budgets';
import { minorToInputText } from '@/domain/money';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { removeBudget, submitBudget } from '@/features/budgets/actions';
import { useBudgets } from '@/features/budgets/budgets-context';
import { useCategories } from '@/features/categories/categories-context';
import { confirmDestructive } from '@/lib/confirm';
import { useTheme } from '@/theme';

/** Changes a budget's limit or removes it. A new limit restarts that budget's alerts. */
export default function EditBudgetScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const budgets = useBudgets();
  const categories = useCategories();
  const [limit, setLimit] = useState<string | null>(null);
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
  const budget = budgets.budgets.find((b) => b.id === id);
  if (!budget) {
    return (
      <CenteredMessage title="Budget not found" message="It may have been removed.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const isOverall = budget.id === OVERALL_BUDGET_ID;
  const name = isOverall
    ? 'Overall spending'
    : (categories.categories.find((c) => c.id === budget.categoryId)?.name ?? 'Unknown category');
  const text = limit ?? minorToInputText(budget.limitMinor, currency);

  async function save() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await submitBudget(
      user!.uid,
      currency,
      { categoryId: budget!.categoryId, limit: text },
      { overall: isOverall },
    );
    setBusy(false);
    if (result.ok) router.back();
    else {
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    }
  }

  function askRemove() {
    confirmDestructive(
      'Remove budget?',
      `The ${name} budget will be removed.`,
      'Remove',
      async () => {
        setBusy(true);
        const result = await removeBudget(user!.uid, budget!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setFormError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">{name}</AppText>
      <TextField
        label={`Limit per period (${currency})`}
        value={text}
        onChangeText={setLimit}
        error={errors.limit}
        keyboardType="decimal-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button title="Save changes" onPress={save} loading={busy} />
      <Button
        title="Remove budget"
        variant="secondary"
        textColor={colors.danger}
        onPress={askRemove}
        disabled={busy}
      />
      <Button title="Cancel" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
