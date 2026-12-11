import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { runCatchUp } from '@/data/recurring';
import { dueKey } from '@/domain/recurrence';

import { useAuth } from '../auth/auth-context';
import { useBudgetAlerts } from '../budgets/use-budget-alerts';

/**
 * Creates the missed occurrences of every recurring rule when the app opens and each time it
 * returns to the foreground (FR-071, D-001). Budget alerts are evaluated for the expenses it
 * created (FR-052). A failure is never shown as an error: the next run tries again.
 */
export function useRecurringCatchUp(): void {
  const uid = useAuth().user?.uid;
  const checkAlerts = useBudgetAlerts();
  const alertsRef = useRef(checkAlerts);
  useEffect(() => {
    alertsRef.current = checkAlerts;
  }, [checkAlerts]);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;

    async function run() {
      const result = await runCatchUp(uid as string);
      if (cancelled) return;
      // One check per category and day is enough: spending is recomputed from the database.
      const seen = new Set<string>();
      for (const created of result.created) {
        if (created.type !== 'expense') continue;
        const key = `${created.categoryId}|${dueKey(created.date)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        alertsRef.current({
          type: 'expense',
          amount: '',
          accountId: '',
          toAccountId: '',
          categoryId: created.categoryId,
          date: created.date,
          note: '',
        });
      }
    }

    void run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [uid]);
}
