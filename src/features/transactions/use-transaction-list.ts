import { useCallback, useEffect, useRef, useState } from 'react';

import { createTransactionPager, type TransactionPager } from '@/data/transactions';
import type { Transaction, TransactionFilter } from '@/domain/transactions';

import { useAuth } from '../auth/auth-context';

export type TransactionListState = {
  items: Transaction[];
  status: 'loading' | 'ready' | 'error';
  loadingMore: boolean;
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
};

/**
 * One period of transactions, newest first, loaded 50 at a time (NFR-004). Filters are part of
 * the key: changing the period or a filter starts a fresh pager. `reload` re-reads from the
 * start, used when the screen regains focus after an edit.
 */
export function useTransactionList(
  startMs: number,
  endMs: number,
  filter: TransactionFilter,
): TransactionListState {
  const uid = useAuth().user?.uid ?? null;
  const { accountId, categoryId, type } = filter;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    view: string;
    items: Transaction[];
    hasMore: boolean;
    error: boolean;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const pager = useRef<{ key: string; pager: TransactionPager } | null>(null);

  // `view` identifies what is on screen (user, period, filters). `key` adds the reload counter.
  // A reload keeps showing the old rows until the new ones arrive, so the list does not blank and
  // jump to the top when the screen regains focus.
  const view = `${uid}|${startMs}|${endMs}|${accountId ?? ''}|${categoryId ?? ''}|${type ?? ''}`;
  const key = `${view}|${attempt}`;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const created = createTransactionPager(
      uid,
      { start: new Date(startMs), endExclusive: new Date(endMs) },
      { accountId, categoryId, type },
    );
    pager.current = { key, pager: created };
    created
      .next()
      .then((page) => {
        if (!cancelled)
          setResult({ key, view, items: page.items, hasMore: page.hasMore, error: false });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, view, items: [], hasMore: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [uid, startMs, endMs, accountId, categoryId, type, attempt, key, view]);

  const current = result?.view === view ? result : null;

  const loadMore = useCallback(() => {
    const active = pager.current;
    if (!active || active.key !== key || !current || !current.hasMore || loadingMore) return;
    setLoadingMore(true);
    active.pager
      .next()
      .then((page) =>
        setResult((prev) =>
          prev && prev.key === key
            ? {
                key,
                view,
                items: [...prev.items, ...page.items],
                hasMore: page.hasMore,
                error: false,
              }
            : prev,
        ),
      )
      .catch(() =>
        setResult((prev) => (prev && prev.key === key ? { ...prev, hasMore: false } : prev)),
      )
      .finally(() => setLoadingMore(false));
  }, [key, view, current, loadingMore]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    items: current?.items ?? [],
    status: !current ? 'loading' : current.error ? 'error' : 'ready',
    loadingMore,
    hasMore: current?.hasMore ?? false,
    loadMore,
    reload,
  };
}
