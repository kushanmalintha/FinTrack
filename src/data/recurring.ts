import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';

import type { RecurringFormData } from '@/domain/recurring-form';
import {
  addDays,
  firstOccurrenceOnOrAfter,
  isEnded,
  nextOccurrenceAfter,
  startOfDay,
} from '@/domain/recurrence';
import { generatedTransactionId, type RecurringRule } from '@/domain/recurring';
import { balanceDeltas, TransactionRuleError, type TransactionType } from '@/domain/transactions';

import { db } from './firebase';
import { applyDeltas, assertAccountsExist, transactionDoc } from './transactions';
import { write } from './write';

/** Occurrences created for one rule in one run. The rest follow on the next run (FR-071). */
export const CATCH_UP_CAP = 366;

const RULE_MISSING_MESSAGE = 'This recurring rule no longer exists.';
const CATEGORY_MISSING_MESSAGE = 'The category used by this recurring rule no longer exists.';

const recurringCollection = (uid: string) => collection(db, 'users', uid, 'recurring');
const ruleDoc = (uid: string, id: string) => doc(db, 'users', uid, 'recurring', id);
const categoryDoc = (uid: string, id: string) => doc(db, 'users', uid, 'categories', id);

function toDate(value: unknown, fallback: Date | null): Date | null {
  return value && typeof (value as Timestamp).toDate === 'function'
    ? (value as Timestamp).toDate()
    : fallback;
}

export function toRule(id: string, data: DocumentData): RecurringRule {
  return {
    id,
    type: data.type === 'income' ? 'income' : 'expense',
    amountMinor: data.amountMinor,
    accountId: data.accountId,
    categoryId: data.categoryId,
    frequency: data.frequency,
    startDate: toDate(data.startDate, new Date(0)) as Date,
    endDate: toDate(data.endDate, null),
    nextDueDate: toDate(data.nextDueDate, new Date(0)) as Date,
    reminderDaysBefore:
      typeof data.reminderDaysBefore === 'number' ? data.reminderDaysBefore : null,
    active: data.active === true,
  };
}

export function subscribeRecurring(
  uid: string,
  onRules: (rules: RecurringRule[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    recurringCollection(uid),
    (snapshot) => onRules(snapshot.docs.map((d) => toRule(d.id, d.data()))),
    onError,
  );
}

/** Creates an active rule. Its first occurrence is the start date, which may be in the past. */
export function createRule(uid: string, fields: RecurringFormData): Promise<string> {
  const ref = doc(recurringCollection(uid));
  return write(async () => {
    const batch = writeBatch(db);
    batch.set(ref, {
      type: fields.type,
      amountMinor: fields.amountMinor,
      accountId: fields.accountId,
      categoryId: fields.categoryId,
      frequency: fields.frequency,
      startDate: Timestamp.fromDate(fields.startDate),
      ...(fields.endDate ? { endDate: Timestamp.fromDate(fields.endDate) } : {}),
      nextDueDate: Timestamp.fromDate(fields.startDate),
      reminderDaysBefore: fields.reminderDaysBefore,
      active: true,
    });
    await batch.commit();
    return ref.id;
  });
}

/**
 * Edits the amount, account, category, end date and reminder. The type, frequency and start date
 * are locked (FR-073), and past transactions are never touched.
 */
export function updateRule(uid: string, id: string, fields: RecurringFormData): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ruleDoc(uid, id));
      if (!snapshot.exists()) throw new TransactionRuleError(RULE_MISSING_MESSAGE);
      tx.update(snapshot.ref, {
        amountMinor: fields.amountMinor,
        accountId: fields.accountId,
        categoryId: fields.categoryId,
        endDate: fields.endDate ? Timestamp.fromDate(fields.endDate) : null,
        reminderDaysBefore: fields.reminderDaysBefore,
      });
    }),
  );
}

/**
 * Pauses or resumes a rule. Resuming skips what fell due while paused: the next due date moves to
 * the first occurrence on or after today, and never backwards.
 */
export function setRuleActive(
  uid: string,
  id: string,
  active: boolean,
  today: Date = new Date(),
): Promise<void> {
  return write(() =>
    runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ruleDoc(uid, id));
      if (!snapshot.exists()) throw new TransactionRuleError(RULE_MISSING_MESSAGE);
      if (!active) {
        tx.update(snapshot.ref, { active: false });
        return;
      }
      const rule = toRule(snapshot.id, snapshot.data());
      const resumed = firstOccurrenceOnOrAfter(rule.startDate, rule.frequency, today);
      const next = resumed.getTime() > rule.nextDueDate.getTime() ? resumed : rule.nextDueDate;
      tx.update(snapshot.ref, { active: true, nextDueDate: Timestamp.fromDate(next) });
    }),
  );
}

/** Deletes the rule only. The transactions it created stay in the history. */
export function deleteRule(uid: string, id: string): Promise<void> {
  return write(() => deleteDoc(ruleDoc(uid, id)));
}

export type CreatedOccurrence = {
  ruleId: string;
  type: TransactionType;
  categoryId: string;
  date: Date;
};

export type CatchUpResult = {
  created: CreatedOccurrence[];
  /** Rules left untouched because their account or category no longer exists. */
  needsAttention: string[];
};

type Step = { kind: 'done' } | { kind: 'step'; created: CreatedOccurrence | null };

/**
 * Creates every missed occurrence of one rule up to `today`, oldest first (FR-071). Each
 * occurrence is its own `runTransaction` that re-reads the rule, writes the transaction under the
 * id `{ruleId}_{dueDate}`, moves the balance and advances `nextDueDate` together (I-4, I-1).
 * Running it twice, or from two devices, therefore creates each occurrence once.
 */
export async function catchUpRule(
  uid: string,
  ruleId: string,
  today: Date,
): Promise<CatchUpResult> {
  const result: CatchUpResult = { created: [], needsAttention: [] };
  const limit = startOfDay(today).getTime();
  for (let i = 0; i < CATCH_UP_CAP; i += 1) {
    let step: Step;
    try {
      step = await write(() =>
        runTransaction(db, async (tx): Promise<Step> => {
          const ruleRef = ruleDoc(uid, ruleId);
          const snapshot = await tx.get(ruleRef);
          if (!snapshot.exists()) return { kind: 'done' };
          const rule = toRule(snapshot.id, snapshot.data());
          const due = startOfDay(rule.nextDueDate);
          if (!rule.active || isEnded(rule) || due.getTime() > limit) return { kind: 'done' };

          const txRef = transactionDoc(uid, generatedTransactionId(rule.id, due));
          const existing = await tx.get(txRef);
          const deltas = balanceDeltas({
            type: rule.type,
            amountMinor: rule.amountMinor,
            accountId: rule.accountId,
            toAccountId: null,
          });
          await assertAccountsExist(tx, uid, Object.keys(deltas));
          if (!(await tx.get(categoryDoc(uid, rule.categoryId))).exists()) {
            throw new TransactionRuleError(CATEGORY_MISSING_MESSAGE);
          }

          const next = nextOccurrenceAfter(rule.startDate, rule.frequency, due);
          let created: CreatedOccurrence | null = null;
          if (!existing.exists()) {
            tx.set(txRef, {
              type: rule.type,
              amountMinor: rule.amountMinor,
              accountId: rule.accountId,
              categoryId: rule.categoryId,
              recurringRuleId: rule.id,
              ...(rule.type === 'expense' ? { refundedMinor: 0 } : {}),
              date: Timestamp.fromDate(due),
              note: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            applyDeltas(uid, deltas, (r, data) => tx.update(r, data));
            created = { ruleId: rule.id, type: rule.type, categoryId: rule.categoryId, date: due };
          }
          tx.update(ruleRef, { nextDueDate: Timestamp.fromDate(next) });
          return { kind: 'step', created };
        }),
      );
    } catch (error) {
      if (error instanceof TransactionRuleError) result.needsAttention.push(ruleId);
      else if (__DEV__) console.warn('Recurring catch-up failed', ruleId, error);
      return result;
    }
    if (step.kind === 'done') return result;
    if (step.created) result.created.push(step.created);
  }
  return result;
}

let inFlight: Promise<CatchUpResult> | null = null;

/**
 * Runs the catch-up for every active rule that is due (FR-071). One run at a time on a device;
 * a call during a run returns the same run. Never throws.
 */
export function runCatchUp(uid: string, today: Date = new Date()): Promise<CatchUpResult> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const result: CatchUpResult = { created: [], needsAttention: [] };
    try {
      // One field, so no composite index. `active` is filtered on the device.
      const endOfToday = new Date(addDays(startOfDay(today), 1).getTime() - 1);
      const snapshot = await getDocs(
        query(recurringCollection(uid), where('nextDueDate', '<=', Timestamp.fromDate(endOfToday))),
      );
      for (const d of snapshot.docs) {
        const rule = toRule(d.id, d.data());
        if (!rule.active || isEnded(rule)) continue;
        const one = await catchUpRule(uid, rule.id, today);
        result.created.push(...one.created);
        result.needsAttention.push(...one.needsAttention);
      }
    } catch (error) {
      if (__DEV__) console.warn('Recurring catch-up query failed', error);
    }
    return result;
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
