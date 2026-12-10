import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ChoiceChips } from '@/components/ChoiceChips';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import { TextField } from '@/components/TextField';
import type { CategoryFormInput } from '@/domain/forms';
import type { CategoryKind } from '@/domain/default-categories';
import type { CategoryColorKey } from '@/theme';

import type { ActionResult } from '../auth/actions';

type Props = {
  initial: CategoryFormInput;
  submitLabel: string;
  /** The kind cannot change once a category exists. */
  kindLocked?: boolean;
  onSubmit: (input: CategoryFormInput) => Promise<ActionResult>;
};

const KINDS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

/** The fields shared by "add category" and "edit category" (FR-030). Goes back on success. */
export function CategoryForm({ initial, submitLabel, kindLocked, onSubmit }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [kind, setKind] = useState<CategoryKind>(initial.kind);
  const [icon, setIcon] = useState(initial.icon);
  const [color, setColor] = useState(initial.color);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setFormError(undefined);
    setErrors({});
    const result = await onSubmit({ name, kind, icon, color });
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
        label={kindLocked ? 'Type (cannot be changed)' : 'Type'}
        options={KINDS}
        value={kind}
        onChange={setKind}
        disabled={kindLocked}
        error={errors.kind}
      />
      <ColorPicker
        value={color}
        onChange={(next: CategoryColorKey) => setColor(next)}
        error={errors.color}
      />
      <IconPicker
        value={icon}
        onChange={setIcon}
        color={(color as CategoryColorKey) || 'gray'}
        error={errors.icon}
      />
      {icon && color ? <CategoryIcon icon={icon} color={color as CategoryColorKey} /> : null}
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
