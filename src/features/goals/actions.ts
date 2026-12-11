import {
  createContribution,
  createGoal,
  deleteContribution,
  deleteGoal,
  getContributions,
  updateGoal,
} from '@/data/goals';
import {
  validateContributionForm,
  validateGoalForm,
  type ContributionFormInput,
  type GoalFormInput,
} from '@/domain/goal-form';
import type { Contribution } from '@/domain/goals';

import type { ActionResult } from '../auth/actions';
import { authErrorMessage } from '../auth/auth-errors';

export async function addGoal(
  uid: string,
  currency: string,
  input: GoalFormInput,
): Promise<ActionResult> {
  const parsed = validateGoalForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createGoal(uid, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function saveGoal(
  uid: string,
  id: string,
  currency: string,
  input: GoalFormInput,
): Promise<ActionResult> {
  const parsed = validateGoalForm(input, currency);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await updateGoal(uid, id, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeGoal(uid: string, id: string): Promise<ActionResult> {
  try {
    await deleteGoal(uid, id);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** `savedMinor` caps a withdrawal; the repository checks it again inside the transaction. */
export async function addContribution(
  uid: string,
  goalId: string,
  currency: string,
  savedMinor: number,
  input: ContributionFormInput,
): Promise<ActionResult> {
  const parsed = validateContributionForm(input, currency, savedMinor);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await createContribution(uid, goalId, parsed.data);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function removeContribution(
  uid: string,
  goalId: string,
  contributionId: string,
): Promise<ActionResult> {
  try {
    await deleteContribution(uid, goalId, contributionId);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/** The contributions of a goal, or null when they cannot be read. */
export async function loadContributions(
  uid: string,
  goalId: string,
): Promise<Contribution[] | null> {
  try {
    return await getContributions(uid, goalId);
  } catch {
    return null;
  }
}
