import { useCallback, useEffect, useState } from 'react';

export type Subscribe<T> = (
  onData: (data: T) => void,
  onError: (error: Error) => void,
) => () => void;

export type SubscriptionState<T> =
  { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; data: T };

/**
 * Follows a live Firestore listener. Pass a memoised `subscribe` (it changes when the user
 * changes) or null when there is nothing to follow. `retry` restarts the listener after an error.
 */
export function useSubscription<T>(subscribe: Subscribe<T> | null): {
  state: SubscriptionState<T>;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  // The last result is tagged with the listener and attempt it came from, so a result from an
  // old listener (for example the previous user) is never shown.
  const [result, setResult] = useState<{
    source: Subscribe<T>;
    attempt: number;
    state: SubscriptionState<T>;
  } | null>(null);

  useEffect(() => {
    if (!subscribe) return;
    return subscribe(
      (data) => setResult({ source: subscribe, attempt, state: { status: 'ready', data } }),
      () => setResult({ source: subscribe, attempt, state: { status: 'error' } }),
    );
  }, [subscribe, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const state: SubscriptionState<T> = !subscribe
    ? { status: 'idle' }
    : result && result.source === subscribe && result.attempt === attempt
      ? result.state
      : { status: 'loading' };

  return { state, retry };
}
