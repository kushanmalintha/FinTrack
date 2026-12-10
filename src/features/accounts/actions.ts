import {
  createAccount,
  deleteAccount,
  isAccountInUse,
  setAccountArchived,
  updateAccount,
} from '@/data/accounts';
import { removalOptions } from '@/domain/accounts';
import { validateAccountForm, type AccountFormInput } from '@/domain/forms';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

export async function addAccount(
  uid: string,
  currency: string,
  input: AccountFormInput,
): Promise<ActionResult> {
  const parsed = validateAccountForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createAccount(uid, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function saveAccount(
  uid: string,
  id: string,
  currency: string,
  input: AccountFormInput,
): Promise<ActionResult> {
  const parsed = validateAccountForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateAccount(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function archiveAccount(
  uid: string,
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  try {
    await setAccountArchived(uid, id, archived);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/**
 * Whether the account can be deleted or only archived (FR-021). If the check itself fails the
 * account is treated as in use, so a failed lookup never allows a delete.
 */
export async function accountRemovalOptions(
  uid: string,
  id: string,
): Promise<ReturnType<typeof removalOptions>> {
  try {
    return removalOptions(await isAccountInUse(uid, id));
  } catch {
    return removalOptions(true);
  }
}

export async function removeAccount(uid: string, id: string): Promise<ActionResult> {
  try {
    if (await isAccountInUse(uid, id)) {
      return { ok: false, error: 'This account has transactions. Archive it instead.' };
    }
    await deleteAccount(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
