import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeRecurring } from '@/data/recurring';
import type { RecurringRule } from '@/domain/recurring';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type RecurringContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  rules: RecurringRule[];
  retry: () => void;
};

const RecurringContext = createContext<RecurringContextValue>({
  status: 'idle',
  rules: [],
  retry: () => {},
});

/** One live listener on the user's recurring rules, shared by its screens and reminders (NFR-006). */
export function RecurringProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<RecurringRule[]>>(
    (onData, onError) => subscribeRecurring(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<RecurringContextValue>(
    () => ({
      status: state.status,
      rules: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <RecurringContext.Provider value={value}>{children}</RecurringContext.Provider>;
}

export function useRecurring(): RecurringContextValue {
  return useContext(RecurringContext);
}
