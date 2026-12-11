import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Appearance } from 'react-native';

import { subscribeProfile } from '@/data/users';
import type { UserProfile } from '@/domain/profile';

import { useAuth } from './auth-context';

export type ProfileState =
  | { status: 'idle' | 'loading' | 'missing' }
  | { status: 'ready'; profile: UserProfile }
  | { status: 'error' };

export type ProfileContextValue = ProfileState & { retry: () => void };

const ProfileContext = createContext<ProfileContextValue>({ status: 'idle', retry: () => {} });

/** Follows `users/{uid}` for the signed-in user. "missing" means onboarding is not finished. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const uid = auth.user?.uid ?? null;
  const [attempt, setAttempt] = useState(0);
  // The last result, tagged with the user and attempt it belongs to, so a stale result is ignored.
  const [result, setResult] = useState<{ key: string; state: ProfileState } | null>(null);

  const key = `${uid}:${attempt}`;

  useEffect(() => {
    if (!uid) return;
    return subscribeProfile(
      uid,
      (profile) =>
        setResult({ key, state: profile ? { status: 'ready', profile } : { status: 'missing' } }),
      () => setResult({ key, state: { status: 'error' } }),
    );
  }, [uid, key]);

  // The theme preference (FR-090) sets the app's colour scheme, so every screen, the status bar and
  // the native pickers follow it through `useColorScheme`. "system" hands control back to the OS.
  const preference = themePreferenceOf(result, key);
  useEffect(() => {
    Appearance.setColorScheme(
      preference === 'light' || preference === 'dark' ? preference : 'auto',
    );
  }, [preference]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo<ProfileContextValue>(() => {
    const state: ProfileState = !uid
      ? { status: 'idle' }
      : result?.key === key
        ? result.state
        : { status: 'loading' };
    return { ...state, retry };
  }, [uid, key, result, retry]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

function themePreferenceOf(
  result: { key: string; state: ProfileState } | null,
  key: string,
): string | null {
  return result?.key === key && result.state.status === 'ready'
    ? result.state.profile.themePreference
    : null;
}

export function useProfile(): ProfileContextValue {
  return useContext(ProfileContext);
}
