import { dueKey, isEnded, startOfDay, type Frequency } from './recurrence';

export type RecurringType = 'income' | 'expense';

export const RECURRING_TYPES: readonly { type: RecurringType; label: string }[] = [
  { type: 'expense', label: 'Expense' },
  { type: 'income', label: 'Income' },
];

export const DEFAULT_REMINDER_DAYS = 1;
export const MAX_REMINDER_DAYS = 30;

export type RecurringRule = {
  id: string;
  type: RecurringType;
  amountMinor: number;
  accountId: string;
  categoryId: string;
  frequency: Frequency;
  startDate: Date;
  endDate: Date | null;
  nextDueDate: Date;
  /** Days before the due day, 0 to 30. Null means no reminder (FR-072). */
  reminderDaysBefore: number | null;
  active: boolean;
};

export type RuleStatus = 'active' | 'paused' | 'ended';

export function ruleStatus(
  rule: Pick<RecurringRule, 'active' | 'endDate' | 'nextDueDate'>,
): RuleStatus {
  if (!rule.active) return 'paused';
  return isEnded(rule) ? 'ended' : 'active';
}

/** The id of the transaction generated for one occurrence (I-4). */
export function generatedTransactionId(ruleId: string, due: Date): string {
  return `${ruleId}_${dueKey(due)}`;
}

/** Active rules by next due date, then paused, then ended. */
export function sortRules(rules: readonly RecurringRule[]): RecurringRule[] {
  const rank = { active: 0, paused: 1, ended: 2 } as const;
  return [...rules].sort((a, b) => {
    const ra = rank[ruleStatus(a)];
    const rb = rank[ruleStatus(b)];
    if (ra !== rb) return ra - rb;
    const da = startOfDay(a.nextDueDate).getTime();
    const db = startOfDay(b.nextDueDate).getTime();
    return da !== db ? da - db : a.id.localeCompare(b.id);
  });
}
