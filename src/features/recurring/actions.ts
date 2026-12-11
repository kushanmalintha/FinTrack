import { createRule, deleteRule, setRuleActive, updateRule } from '@/data/recurring';
import { validateRecurringForm, type RecurringFormInput } from '@/domain/recurring-form';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';
import { requestNotificationPermission } from '../budgets/notifications';

/**
 * Notification permission is asked in context, when a rule is saved with a reminder (FR-092). A
 * refusal changes nothing: the rule is still saved and the app works as before.
 */
async function askForReminderPermission(reminderOn: boolean): Promise<void> {
  if (reminderOn) await requestNotificationPermission();
}

export async function addRule(
  uid: string,
  currency: string,
  input: RecurringFormInput,
): Promise<ActionResult> {
  const parsed = validateRecurringForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createRule(uid, parsed.data);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
  await askForReminderPermission(input.reminderOn);
  return { ok: true };
}

/** The type, frequency and start date are locked, so the form passes the stored values back. */
export async function saveRule(
  uid: string,
  id: string,
  currency: string,
  input: RecurringFormInput,
): Promise<ActionResult> {
  const parsed = validateRecurringForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateRule(uid, id, parsed.data);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
  await askForReminderPermission(input.reminderOn);
  return { ok: true };
}

export async function setActive(uid: string, id: string, active: boolean): Promise<ActionResult> {
  try {
    await setRuleActive(uid, id, active);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeRule(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteRule(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
