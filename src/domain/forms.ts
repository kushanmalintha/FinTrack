import { z } from 'zod';

import { validate, type ValidationResult } from './auth-schemas';
import { ACCOUNT_TYPES, type AccountType } from './accounts';
import { isCategoryIcon, type CategoryIconKey } from './category-icons';
import type { CategoryKind } from './default-categories';
import { parseSignedAmountToMinor } from './money';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

export const ACCOUNT_NAME_MAX = 60;
export const CATEGORY_NAME_MAX = 40;

const accountTypes = ACCOUNT_TYPES.map((t) => t.type) as [AccountType, ...AccountType[]];

const accountFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(ACCOUNT_NAME_MAX, `Use at most ${ACCOUNT_NAME_MAX} characters`),
  type: z.enum(accountTypes, { error: 'Choose an account type' }),
  openingBalance: z.string(),
});

export type AccountFormInput = { name: string; type: AccountType; openingBalance: string };
export type AccountFormData = { name: string; type: AccountType; openingBalanceMinor: number };

/** Validates the account form. A blank opening balance means 0. */
export function validateAccountForm(
  input: AccountFormInput,
  currencyCode: string,
): ValidationResult<AccountFormData> {
  const parsed = validate(accountFormSchema, input);
  if (!parsed.ok) return parsed;
  const text = parsed.data.openingBalance.trim();
  const openingBalanceMinor = text === '' ? 0 : parseSignedAmountToMinor(text, currencyCode);
  if (openingBalanceMinor === null) {
    return { ok: false, errors: { openingBalance: 'Enter a valid amount, for example 1250.50' } };
  }
  return {
    ok: true,
    data: { name: parsed.data.name, type: parsed.data.type, openingBalanceMinor },
  };
}

const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(CATEGORY_NAME_MAX, `Use at most ${CATEGORY_NAME_MAX} characters`),
  kind: z.enum(['income', 'expense'], { error: 'Choose income or expense' }),
  icon: z.string().refine(isCategoryIcon, 'Choose an icon'),
  color: z.enum(CATEGORY_COLOR_KEYS, { error: 'Choose a colour' }),
});

export type CategoryFormInput = {
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
};
export type CategoryFormData = {
  name: string;
  kind: CategoryKind;
  icon: CategoryIconKey;
  color: CategoryColorKey;
};

export function validateCategoryForm(input: CategoryFormInput): ValidationResult<CategoryFormData> {
  return validate(categoryFormSchema, input) as ValidationResult<CategoryFormData>;
}
