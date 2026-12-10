import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import { subscribeCategories } from '@/data/categories';
import type { Category } from '@/domain/categories';
import { useSubscription, type Subscribe } from '@/lib/use-subscription';

import { useAuth } from '../auth/auth-context';

export type CategoriesContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  categories: Category[];
  retry: () => void;
};

const CategoriesContext = createContext<CategoriesContextValue>({
  status: 'idle',
  categories: [],
  retry: () => {},
});

/** One live listener on the user's categories, shared by every screen (NFR-006). */
export function CategoriesProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const subscribe = useCallback<Subscribe<Category[]>>(
    (onData, onError) => subscribeCategories(uid as string, onData, onError),
    [uid],
  );
  const { state, retry } = useSubscription(uid ? subscribe : null);

  const value = useMemo<CategoriesContextValue>(
    () => ({
      status: state.status,
      categories: state.status === 'ready' ? state.data : [],
      retry,
    }),
    [state, retry],
  );
  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories(): CategoriesContextValue {
  return useContext(CategoriesContext);
}
