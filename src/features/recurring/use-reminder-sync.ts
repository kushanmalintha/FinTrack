import { useEffect } from 'react';

import { useProfile } from '../auth/profile-context';
import { useCategories } from '../categories/categories-context';
import { useRecurring } from './recurring-context';
import { syncReminders } from './reminders';

/**
 * Keeps the scheduled reminders in step with the rules (FR-072). The rules listener fires after a
 * catch-up, a save, a pause and a delete, so every change reschedules.
 */
export function useReminderSync(): void {
  const profile = useProfile();
  const { status, rules } = useRecurring();
  const { categories } = useCategories();
  const currency = profile.status === 'ready' ? profile.profile.currency : null;

  useEffect(() => {
    if (status !== 'ready' || !currency) return;
    void syncReminders(rules, currency, (id) => categories.find((c) => c.id === id)?.name ?? null);
  }, [status, rules, currency, categories]);
}
