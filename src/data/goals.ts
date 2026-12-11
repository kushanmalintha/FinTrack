import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentData,
  type Transaction as FirestoreTransaction,
} from 'firebase/firestore';

import type { ContributionFormData, GoalFormData } from '@/domain/goal-form';
import {
  applyContribution,
  canRemoveContribution,
  savedAfterRemoval,
  type Contribution,
  type Goal,
} from '@/domain/goals';
import { TransactionRuleError } from '@/domain/transactions';

import { db } from './firebase';
import { write } from './write';

const OVER_WITHDRAWAL_MESSAGE = 'You cannot withdraw more than is saved in this goal.';
const CANNOT_REMOVE_MESSAGE =
  'Removing this contribution would leave the goal with less than zero saved.';
const GOAL_MISSING_MESSAGE = 'This goal no longer exists.';
const CONTRIBUTION_MISSING_MESSAGE = 'This contribution no longer exists.';

/** Firestore batches hold at most 500 writes; stay well under it. */
const DELETE_CHUNK = 400;

const goalsCollection = (uid: string) => collection(db, 'users', uid, 'goals');
const goalDoc = (uid: string, id: string) => doc(db, 'users', uid, 'goals', id);
const contributionsCollection = (uid: string, goalId: string) =>
  collection(db, 'users', uid, 'goals', goalId, 'contributions');

function toDate(value: unknown, fallback: Date | null): Date | null {
  return value && typeof (value as Timestamp).toDate === 'function'
    ? (value as Timestamp).toDate()
    : fallback;
}

function toGoal(id: string, data: DocumentData): Goal {
  return {
    id,
    name: data.name,
    targetMinor: data.targetMinor,
    savedMinor: data.savedMinor,
    targetDate: toDate(data.targetDate, null),
    completedAt: toDate(data.completedAt, null),
  };
}

function toContribution(id: string, data: DocumentData): Contribution {
  return {
    id,
    amountMinor: data.amountMinor,
    direction: data.direction === 'withdraw' ? 'withdraw' : 'add',
    date: toDate(data.date, new Date(0)) as Date,
    note: typeof data.note === 'string' ? data.note : '',
  };
}

export function subscribeGoals(
  uid: string,
  onGoals: (goals: Goal[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    goalsCollection(uid),
    (snapshot) => onGoals(snapshot.docs.map((d) => toGoal(d.id, d.data()))),
    onError,
  );
}

async function readGoal(tx: FirestoreTransaction, uid: string, id: string) {
  const snapshot = await tx.get(goalDoc(uid, id));
  if (!snapshot.exists()) throw new TransactionRuleError(GOAL_MISSING_MESSAGE);
  return { ref: snapshot.ref, goal: toGoal(snapshot.id, snapshot.data()), data: snapshot.data() };
}

/**
 * The `completedAt` value to write: a new server time when the goal has just reached its target,
 * the stored time while it stays reached, and null once it drops below the target (FR-062).
 */
function completedAtField(saved: number, target: number, existing: unknown) {
  if (saved < target) return null;
  return existing && typeof (existing as Timestamp).toDate === 'function'
    ? existing
    : serverTimestamp();
}

/** The contributions of one goal, newest first. One `orderBy` on `date`, so no composite index. */
export async function getContributions(uid: string, goalId: string): Promise<Contribution[]> {
  const snapshot = await getDocs(
    query(contributionsCollection(uid, goalId), orderBy('date', 'desc')),
  );
  return snapshot.docs.map((d) => toContribution(d.id, d.data()));
}

/** Creates a goal with nothing saved (FR-060). */
export function createGoal(uid: string, fields: GoalFormData): Promise<string> {
  const ref = doc(goalsCollection(uid));
  return write(async () => {
    const batch = writeBatch(db);
    batch.set(ref, {
      name: fields.name,
      targetMinor: fields.targetMinor,
      savedMinor: 0,
      ...(fields.targetDate ? { targetDate: Timestamp.fromDate(fields.targetDate) } : {}),
    });
    await batch.commit();
    return ref.id;
  });
}

/** Edits a goal and recomputes completion, since a new target can complete or reopen it. */
export function updateGoal(uid: string, id: string, fields: GoalFormData): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref, goal, data } = await readGoal(tx, uid, id);
      tx.update(ref, {
        name: fields.name,
        targetMinor: fields.targetMinor,
        targetDate: fields.targetDate ? Timestamp.fromDate(fields.targetDate) : null,
        completedAt: completedAtField(goal.savedMinor, fields.targetMinor, data.completedAt),
      });
    }),
  );
}

/**
 * Deletes a goal and its contributions. The goal goes in the first batch because the rules allow a
 * contribution to be removed on its own only while it reverses the goal total (I-2); the rest
 * follow in chunks.
 */
export function deleteGoal(uid: string, id: string): Promise<void> {
  return write(async () => {
    const snapshot = await getDocs(contributionsCollection(uid, id));
    const refs = snapshot.docs.map((d) => d.ref);
    for (let i = 0; i === 0 || i < refs.length; i += DELETE_CHUNK) {
      const batch = writeBatch(db);
      if (i === 0) batch.delete(goalDoc(uid, id));
      for (const ref of refs.slice(i, i + DELETE_CHUNK)) batch.delete(ref);
      await batch.commit();
    }
  });
}

/**
 * Adds or withdraws money: writes the contribution and the goal's `savedMinor` and `completedAt`
 * together (I-2, FR-061). No account is touched (D-015).
 */
export function createContribution(
  uid: string,
  goalId: string,
  fields: ContributionFormData,
): Promise<string> {
  const ref = doc(contributionsCollection(uid, goalId));
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref: goalRef, goal, data } = await readGoal(tx, uid, goalId);
      if (fields.direction === 'withdraw' && fields.amountMinor > goal.savedMinor) {
        throw new TransactionRuleError(OVER_WITHDRAWAL_MESSAGE);
      }
      const savedMinor = applyContribution(goal.savedMinor, fields.direction, fields.amountMinor);
      tx.set(ref, {
        amountMinor: fields.amountMinor,
        direction: fields.direction,
        date: Timestamp.fromDate(fields.date),
        note: fields.note,
      });
      tx.update(goalRef, {
        savedMinor,
        completedAt: completedAtField(savedMinor, goal.targetMinor, data.completedAt),
      });
      return ref.id;
    }),
  );
}

/** Removes a contribution and reverses its effect on the goal in the same transaction (I-2). */
export function deleteContribution(
  uid: string,
  goalId: string,
  contributionId: string,
): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const { ref: goalRef, goal, data } = await readGoal(tx, uid, goalId);
      const contributionRef = doc(contributionsCollection(uid, goalId), contributionId);
      const snapshot = await tx.get(contributionRef);
      if (!snapshot.exists()) throw new TransactionRuleError(CONTRIBUTION_MISSING_MESSAGE);
      const contribution = toContribution(snapshot.id, snapshot.data());
      if (!canRemoveContribution(goal, contribution)) {
        throw new TransactionRuleError(CANNOT_REMOVE_MESSAGE);
      }
      const savedMinor = savedAfterRemoval(goal.savedMinor, contribution);
      tx.delete(contributionRef);
      tx.update(goalRef, {
        savedMinor,
        completedAt: completedAtField(savedMinor, goal.targetMinor, data.completedAt),
      });
    }),
  );
}
