import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';

import type { ThemePreference, UserProfile, UserProfileData } from '@/domain/profile';

import { db } from './firebase';
import { write } from './write';

function userDoc(uid: string) {
  return doc(db, 'users', uid);
}

function toProfile(data: DocumentData): UserProfile {
  const createdAt = data.createdAt;
  return {
    displayName: data.displayName,
    currency: data.currency,
    currencyExponent: data.currencyExponent,
    budgetStartDay: data.budgetStartDay,
    themePreference: data.themePreference as ThemePreference,
    onboardingComplete: data.onboardingComplete,
    defaultCategoriesSeeded: data.defaultCategoriesSeeded === true,
    createdAt: createdAt && typeof createdAt.toDate === 'function' ? createdAt.toDate() : null,
  };
}

/**
 * Listens to `users/{uid}`. Calls `onProfile(null)` when the document does not exist yet
 * (onboarding not finished). The first profile is only reported once the server has confirmed it,
 * so a rejected creation never lets the user into the app. After that, an edit (a setting, the
 * name) is reported at once with its new value: treating it as "missing" until the server
 * answered would send the user out of the app and back to the home screen on every save.
 */
export function subscribeProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): () => void {
  let confirmed = false;
  return onSnapshot(
    userDoc(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists()) {
        confirmed = false;
        onProfile(null);
        return;
      }
      if (snapshot.metadata.hasPendingWrites && !confirmed) {
        onProfile(null);
        return;
      }
      confirmed = true;
      onProfile(toProfile(snapshot.data()));
    },
    onError,
  );
}

/** Creates the profile when onboarding finishes (FR-010). Blocked offline (D-007). */
export function createProfile(uid: string, profile: UserProfileData): Promise<void> {
  return write(() => setDoc(userDoc(uid), { ...profile, createdAt: serverTimestamp() }));
}

/** Saves the budget start day (FR-013). History regroups by computation, so nothing else changes. */
export function updateBudgetStartDay(uid: string, day: number): Promise<void> {
  return write(() => updateDoc(userDoc(uid), { budgetStartDay: day }));
}

/** Saves the currency. The caller must first check the currency lock (FR-012). */
export function updateCurrency(uid: string, code: string, exponent: 0 | 2 | 3): Promise<void> {
  return write(() => updateDoc(userDoc(uid), { currency: code, currencyExponent: exponent }));
}

/** Saves the theme preference (FR-090). */
export function updateThemePreference(uid: string, preference: ThemePreference): Promise<void> {
  return write(() => updateDoc(userDoc(uid), { themePreference: preference }));
}

/** Saves the display name (FR-091). The caller validates it first. */
export function updateDisplayName(uid: string, displayName: string): Promise<void> {
  return write(() => updateDoc(userDoc(uid), { displayName }));
}
