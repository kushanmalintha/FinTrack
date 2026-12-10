import {
  createCategory,
  deleteCategory,
  isCategoryInUse,
  setCategoryArchived,
  updateCategory,
} from '@/data/categories';
import { removalOptions } from '@/domain/accounts';
import { validateCategoryForm, type CategoryFormInput } from '@/domain/forms';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

export async function addCategory(uid: string, input: CategoryFormInput): Promise<ActionResult> {
  const parsed = validateCategoryForm(input);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createCategory(uid, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** Saves name, icon and colour. The kind is fixed once a category exists. */
export async function saveCategory(
  uid: string,
  id: string,
  input: CategoryFormInput,
): Promise<ActionResult> {
  const parsed = validateCategoryForm(input);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    const { name, icon, color } = parsed.data;
    await updateCategory(uid, id, { name, icon, color });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function archiveCategory(
  uid: string,
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  try {
    await setCategoryArchived(uid, id, archived);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** Delete or archive-only (FR-031). A failed lookup is treated as "in use". */
export async function categoryRemovalOptions(
  uid: string,
  id: string,
): Promise<ReturnType<typeof removalOptions>> {
  try {
    return removalOptions(await isCategoryInUse(uid, id));
  } catch {
    return removalOptions(true);
  }
}

export async function removeCategory(uid: string, id: string): Promise<ActionResult> {
  try {
    if (await isCategoryInUse(uid, id)) {
      return { ok: false, error: 'This category is used by transactions. Archive it instead.' };
    }
    await deleteCategory(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
