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
    items: Transaction[];
    hasMore: boolean;
    error: boolean;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const pager = useRef<{ key: string; pager: TransactionPager } | null>(null);

  const key = `${uid}|${startMs}|${endMs}|${accountId ?? ''}|${categoryId ?? ''}|${type ?? ''}|${attempt}`;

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
        if (!cancelled) setResult({ key, items: page.items, hasMore: page.hasMore, error: false });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, items: [], hasMore: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [uid, startMs, endMs, accountId, categoryId, type, attempt, key]);

  const current = result?.key === key ? result : null;

  const loadMore = useCallback(() => {
    const active = pager.current;
    if (!active || active.key !== key || !current || !current.hasMore || loadingMore) return;
    setLoadingMore(true);
    active.pager
      .next()
      .then((page) =>
        setResult((prev) =>
          prev && prev.key === key
            ? { key, items: [...prev.items, ...page.items], hasMore: page.hasMore, error: false }
            : prev,
        ),
      )
      .catch(() =>
        setResult((prev) => (prev && prev.key === key ? { ...prev, hasMore: false } : prev)),
      )
      .finally(() => setLoadingMore(false));
  }, [key, current, loadingMore]);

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
