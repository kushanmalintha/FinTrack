import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeGoals } from '@/data/goals';
import type { Goal } from '@/domain/goals';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type GoalsContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  goals: Goal[];
  retry: () => void;
};

const GoalsContext = createContext<GoalsContextValue>({
  status: 'idle',
  goals: [],
  retry: () => {},
});

/** One live listener on the user's goals, shared by the goal screens (NFR-006). */
export function GoalsProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Goal[]>>(
    (onData, onError) => subscribeGoals(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<GoalsContextValue>(
    () => ({
      status: state.status,
      goals: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <GoalsContext.Provider value={value}>{children}</GoalsContext.Provider>;
}

export function useGoals(): GoalsContextValue {
  return useContext(GoalsContext);
}
