import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getRangeTransactions } from '@/data/transactions';
import type { Transaction } from '@/domain/transactions';

import { useAuth } from '../auth/auth-context';

type Loaded = { key: string; status: 'ready' | 'error'; data: Transaction[] };

export type RangeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Transaction[] };

/**
 * The transactions of a date range, loaded once and again each time the screen regains focus, so
 * a change made on another screen shows up (FR-081). `startMs` and `endMs` are numbers so the
 * load only restarts when the range really changes. A failure is an error state, never numbers.
 */
export function useRangeTransactions(
  startMs: number | null,
  endMs: number | null,
): { state: RangeState; retry: () => void } {
  const uid = useAuth().user?.uid ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The attempt is part of the key, so a retry loads again and shows the loading state.
  const key = `${startMs}-${endMs}-${attempt}`;

  useFocusEffect(
    useCallback(() => {
      if (!uid || startMs === null || endMs === null) return;
      let cancelled = false;
      getRangeTransactions(uid, { start: new Date(startMs), endExclusive: new Date(endMs) })
        .then((data) => {
          if (!cancelled) setLoaded({ key, status: 'ready', data });
        })
        .catch(() => {
          if (!cancelled) setLoaded({ key, status: 'error', data: [] });
        });
      return () => {
        cancelled = true;
      };
    }, [uid, startMs, endMs, key]),
  );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (!loaded || loaded.key !== key) return { state: { status: 'loading' }, retry };
  if (loaded.status === 'error') return { state: { status: 'error' }, retry };
  return { state: { status: 'ready', data: loaded.data }, retry };
}
