import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeLoans } from '@/data/loans';
import type { Loan } from '@/domain/loans';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type LoansContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  loans: Loan[];
  retry: () => void;
};

const LoansContext = createContext<LoansContextValue>({
  status: 'idle',
  loans: [],
  retry: () => {},
});

/** One live listener on the user's loans, shared by the debts screens and list rows (NFR-006). */
export function LoansProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Loan[]>>(
    (onData, onError) => subscribeLoans(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<LoansContextValue>(
    () => ({
      status: state.status,
      loans: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <LoansContext.Provider value={value}>{children}</LoansContext.Provider>;
}

export function useLoans(): LoansContextValue {
  return useContext(LoansContext);
}
