import { useCallback } from 'react';

import { subscribePeriodTransactions, type DateRange } from '@/data/transactions';
import type { Transaction } from '@/domain/transactions';
import { useSubscription, type Subscribe, type SubscriptionState } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

/**
 * Live transactions of one budget period, for the home summary (FR-043). `startMs` and `endMs`
 * are the range as numbers so the subscription only restarts when the period really changes.
 */
export function usePeriodTransactions(
  startMs: number | null,
  endMs: number | null,
): { state: SubscriptionState<Transaction[]>; retry: () => void } {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Transaction[]>>(
    (onData, onError) => {
      const range: DateRange = {
        start: new Date(startMs as number),
        endExclusive: new Date(endMs as number),
      };
      return subscribePeriodTransactions(uid as string, range, onData, onError);
    },
    [uid, startMs, endMs],
  );
  return useSubscription(uid && startMs !== null && endMs !== null ? subscribe : null);
}
