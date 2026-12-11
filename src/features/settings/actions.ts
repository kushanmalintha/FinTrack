import { deleteAllUserData } from '@/data/account-deletion';
import {
  currentAuthUser,
  deleteSignedInUser,
  reauthenticateWithPassword,
  signOutUser,
} from '@/data/auth';
import { hasAnyTransaction } from '@/data/transactions';
import {
  updateBudgetStartDay,
  updateCurrency,
  updateDisplayName,
  updateThemePreference,
} from '@/data/users';
import { findCurrency, getExponent } from '@/domain/currencies';
import { isValidStartDay } from '@/domain/periods';
import { validateDisplayName, type ThemePreference } from '@/domain/profile';
import { cancelScheduledWithPrefix } from '@/features/budgets/notifications';
import { REMINDER_PREFIX } from '@/features/recurring/reminders';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage, errorCode } from '../auth/auth-errors';

export async function changeBudgetStartDay(uid: string, day: number): Promise<ActionResult> {
  if (!isValidStartDay(day)) return { ok: false, error: 'Choose a day from 1 to 28.' };
  try {
    await updateBudgetStartDay(uid, day);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** True when the currency can still be changed: no transaction exists yet (FR-012). */
export async function isCurrencyLocked(uid: string): Promise<boolean> {
  try {
    return await hasAnyTransaction(uid);
  } catch {
    // If the check fails, treat the currency as locked rather than risk mixing currencies.
    return true;
  }
}

/**
 * Changes the currency until the first transaction exists (FR-012). Amounts are stored in minor
 * units, so a currency with a different number of decimals is refused while accounts exist:
 * their balances would silently change value.
 */
export async function changeCurrency(
  uid: string,
  code: string,
  current: { exponent: number; accountCount: number },
): Promise<ActionResult> {
  if (!findCurrency(code)) return { ok: false, error: 'Choose a supported currency.' };
  if (getExponent(code) !== current.exponent && current.accountCount > 0) {
    return {
      ok: false,
      error:
        'This currency uses a different number of decimals. Delete your accounts first, or pick one with the same decimals.',
    };
  }
  try {
    if (await hasAnyTransaction(uid)) {
      return {
        ok: false,
        error: 'The currency cannot be changed after you have added a transaction.',
      };
    }
    await updateCurrency(uid, code, getExponent(code));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function changeThemePreference(
  uid: string,
  preference: ThemePreference,
): Promise<ActionResult> {
  try {
    await updateThemePreference(uid, preference);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function changeDisplayName(uid: string, input: string): Promise<ActionResult> {
  const checked = validateDisplayName(input);
  if (!checked.ok) return { ok: false, fieldErrors: { displayName: checked.error } };
  try {
    await updateDisplayName(uid, checked.name);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

const WRONG_PASSWORD_CODES = ['auth/invalid-credential', 'auth/wrong-password'];

/**
 * Permanently deletes the account and all its data (FR-005). The password is confirmed first, so
 * the sign-in is recent enough for Firebase to delete the user and nothing is deleted on a typo.
 * Data goes next, then the Auth user. The data step can be run again after a failure.
 */
export async function deleteAccount(
  password: string,
  onProgress?: (done: number, total: number) => void,
): Promise<ActionResult> {
  if (password === '') return { ok: false, fieldErrors: { password: 'Enter your password' } };
  try {
    await reauthenticateWithPassword(password);
  } catch (error) {
    const code = errorCode(error);
    if (code && WRONG_PASSWORD_CODES.includes(code)) {
      return { ok: false, fieldErrors: { password: 'Incorrect password.' } };
    }
    return { ok: false, error: authErrorMessage(error) };
  }
  const user = currentAuthUser();
  if (!user) return { ok: false, error: 'Please sign in again to continue.' };
  try {
    await deleteAllUserData(user.uid, onProgress);
    await cancelScheduledWithPrefix(REMINDER_PREFIX);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
  try {
    await deleteSignedInUser();
    return { ok: true };
  } catch {
    // The data is gone but the sign-in remains. Sign out so the user is not left in onboarding
    // with an account that has no profile; they can run the deletion again after signing in.
    await signOutUser().catch(() => undefined);
    return {
      ok: false,
      error:
        'Your data was deleted, but the sign-in could not be removed, and you have been signed out. You can remove the user in the Firebase console, or sign in again and start fresh.',
    };
  }
}
