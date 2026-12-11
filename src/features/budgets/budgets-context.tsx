import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeBudgets } from '@/data/budgets';
import type { Budget } from '@/domain/budgets';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type BudgetsContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  budgets: Budget[];
  retry: () => void;
};

const BudgetsContext = createContext<BudgetsContextValue>({
  status: 'idle',
  budgets: [],
  retry: () => {},
});

/** One live listener on the user's budgets, shared by every screen (NFR-006). */
export function BudgetsProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Budget[]>>(
    (onData, onError) => subscribeBudgets(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<BudgetsContextValue>(
    () => ({
      status: state.status,
      budgets: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <BudgetsContext.Provider value={value}>{children}</BudgetsContext.Provider>;
}

export function useBudgets(): BudgetsContextValue {
  return useContext(BudgetsContext);
}
