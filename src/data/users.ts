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
 * (onboarding not finished). A write that the server has not confirmed is ignored, so a rejected
 * write never lets the user into the app; the listener fires again once the server confirms it.
 */
export function subscribeProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    userDoc(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists() || snapshot.metadata.hasPendingWrites) {
        onProfile(null);
        return;
      }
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
