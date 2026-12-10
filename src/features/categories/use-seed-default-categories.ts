import { useEffect, useRef } from 'react';

import { ensureDefaultCategories } from '@/data/categories';

import { useAuth } from '../auth/auth-context';
import { useProfile } from '../auth/profile-context';

/**
 * Creates the default categories (FR-014) once per account. It runs when the profile is ready
 * and says the categories are not seeded yet, at most once per launch per user. A failure (for
 * example no connection) is silent and retried at the next launch; the transaction in
 * `ensureDefaultCategories` makes a repeat safe.
 */
export function useSeedDefaultCategories(): void {
  const uid = useAuth().user?.uid ?? null;
  const profile = useProfile();
  const needsSeeding = profile.status === 'ready' && !profile.profile.defaultCategoriesSeeded;
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!uid || !needsSeeding || startedFor.current === uid) return;
    startedFor.current = uid;
    ensureDefaultCategories(uid).catch(() => {
      // Allow another attempt, for example after the profile listener fires again.
      startedFor.current = null;
    });
  }, [uid, needsSeeding]);
}
