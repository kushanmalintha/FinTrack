import { useCallback } from 'react';

import type { TransactionFormInput } from '@/domain/transaction-form';

import { useProfile } from '../auth/profile-context';
import { useAuth } from '../auth/auth-context';
import { useCategories } from '../categories/categories-context';
import { useAlertNotices } from './alert-notice';
import { evaluateBudgetAlerts } from './alerts';
import { useBudgets } from './budgets-context';
import { showLocalNotification } from './notifications';

/**
 * Returns a function to call after a transaction was saved. It raises any budget alert as an
 * in-app notice and, when permitted, a local notification (FR-052, FR-092).
 */
export function useBudgetAlerts(): (input: TransactionFormInput) => void {
  const { user } = useAuth();
  const profile = useProfile();
  const { budgets } = useBudgets();
  const { categories } = useCategories();
  const { push } = useAlertNotices();
  const uid = user?.uid;
  const startDay = profile.status === 'ready' ? profile.profile.budgetStartDay : 1;

  return useCallback(
    (input: TransactionFormInput) => {
      if (!uid) return;
      void evaluateBudgetAlerts(
        uid,
        { type: input.type, categoryId: input.categoryId || null, date: input.date },
        budgets,
        startDay,
        (id) => categories.find((c) => c.id === id)?.name ?? null,
      ).then((notices) => {
        for (const notice of notices) {
          push(notice);
          void showLocalNotification(notice.title, notice.body);
        }
      });
    },
    [uid, budgets, startDay, categories, push],
  );
}
