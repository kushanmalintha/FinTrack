import { hasAnyTransaction } from '@/data/transactions';
import { updateBudgetStartDay, updateCurrency } from '@/data/users';
import { findCurrency, getExponent } from '@/domain/currencies';
import { isValidStartDay } from '@/domain/periods';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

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
