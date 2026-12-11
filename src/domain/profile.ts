import { getExponent } from './currencies';

export type ThemePreference = 'system' | 'light' | 'dark';

export const DISPLAY_NAME_MAX = 50;

/** The fields of `users/{uid}` that the app writes, without the server-set `createdAt`. */
export type UserProfileData = {
  displayName: string;
  currency: string;
  currencyExponent: 0 | 2 | 3;
  budgetStartDay: number;
  themePreference: ThemePreference;
  onboardingComplete: boolean;
};

/**
 * A profile as read back from Firestore. `createdAt` is null until the server confirms the write.
 * `defaultCategoriesSeeded` is false until the default categories have been created (FR-014).
 */
export type UserProfile = UserProfileData & {
  defaultCategoriesSeeded: boolean;
  createdAt: Date | null;
};

/**
 * Builds the profile written when onboarding finishes (FR-010).
 * Throws for an unsupported currency code.
 */
export function buildProfile(
  displayName: string,
  currencyCode: string,
  budgetStartDay = 1,
): UserProfileData {
  const name = displayName.trim().slice(0, DISPLAY_NAME_MAX);
  return {
    displayName: name === '' ? 'FinTrack user' : name,
    currency: currencyCode,
    currencyExponent: getExponent(currencyCode),
    budgetStartDay,
    themePreference: 'system',
    onboardingComplete: true,
  };
}

/** A readable default name when the Auth account has no display name. */
export function fallbackDisplayName(displayName: string | null, email: string | null): string {
  const name = displayName?.trim();
  if (name) return name;
  const local = email?.split('@')[0]?.trim();
  return local ? local : 'FinTrack user';
}
