import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeAccounts } from '@/data/accounts';
import type { Account } from '@/domain/accounts';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type AccountsContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  accounts: Account[];
  retry: () => void;
};

const AccountsContext = createContext<AccountsContextValue>({
  status: 'idle',
  accounts: [],
  retry: () => {},
});

/** One live listener on the user's accounts, shared by every screen (NFR-006). */
export function AccountsProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Account[]>>(
    (onData, onError) => subscribeAccounts(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<AccountsContextValue>(
    () => ({
      status: state.status,
      accounts: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <AccountsContext.Provider value={value}>{children}</AccountsContext.Provider>;
}

export function useAccounts(): AccountsContextValue {
  return useContext(AccountsContext);
}
