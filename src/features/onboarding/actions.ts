import { createProfile } from '@/data/users';
import { findCurrency } from '@/domain/currencies';
import { isValidStartDay } from '@/domain/periods';
import { buildProfile, fallbackDisplayName } from '@/domain/profile';
import { currentAuthUser, type AuthUser } from '@/data/auth';
import { authErrorMessage } from '@/features/auth/auth-errors';
import type { ActionResult } from '@/features/auth/actions';

/** Saves the chosen currency and finishes onboarding (FR-010). */
export async function completeOnboarding(
  user: AuthUser,
  currencyCode: string | null,
  budgetStartDay = 1,
): Promise<ActionResult> {
  if (!currencyCode || !findCurrency(currencyCode)) {
    return { ok: false, error: 'Choose a currency to continue.' };
  }
  if (!isValidStartDay(budgetStartDay)) {
    return { ok: false, error: 'Choose a budget start day from 1 to 28.' };
  }
  try {
    // Sign-up saves the display name after the first auth event, so read the latest user.
    const latest = currentAuthUser() ?? user;
    const name = fallbackDisplayName(latest.displayName, latest.email);
    await createProfile(user.uid, buildProfile(name, currencyCode, budgetStartDay));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
