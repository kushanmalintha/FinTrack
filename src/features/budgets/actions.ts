import { deleteBudget, saveBudget } from '@/data/budgets';
import { validateBudgetForm, type BudgetFormInput } from '@/domain/budgets';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';
import { requestNotificationPermission } from './notifications';

/**
 * Creates or edits a budget (FR-050, FR-054). The first save asks for notification permission
 * in context (FR-092); a refusal changes nothing, because in-app notices always work.
 */
export async function submitBudget(
  uid: string,
  currency: string,
  input: BudgetFormInput,
  options: { overall: boolean },
): Promise<ActionResult> {
  const parsed = validateBudgetForm(input, currency, options);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await saveBudget(uid, parsed.data.categoryId, parsed.data.limitMinor);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
  void requestNotificationPermission();
  return { ok: true };
}

export async function removeBudget(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteBudget(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
