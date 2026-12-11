import { addMinor, subtractMinor } from './money';

export type ContributionDirection = 'add' | 'withdraw';

export const CONTRIBUTION_DIRECTIONS: readonly {
  direction: ContributionDirection;
  label: string;
}[] = [
  { direction: 'add', label: 'Add money' },
  { direction: 'withdraw', label: 'Withdraw money' },
];

export type Goal = {
  id: string;
  name: string;
  targetMinor: number;
  savedMinor: number;
  targetDate: Date | null;
  completedAt: Date | null;
};

export type Contribution = {
  id: string;
  amountMinor: number;
  direction: ContributionDirection;
  date: Date;
  note: string;
};

/** The change a contribution makes to `savedMinor` (I-2). Goals never touch accounts (D-015). */
export function contributionDelta(direction: ContributionDirection, amountMinor: number): number {
  return direction === 'add' ? amountMinor : -amountMinor;
}

/** The new saved amount after a contribution. Throws if it would go below zero. */
export function applyContribution(
  savedMinor: number,
  direction: ContributionDirection,
  amountMinor: number,
): number {
  const next = addMinor(savedMinor, contributionDelta(direction, amountMinor));
  if (next < 0) throw new RangeError('A goal cannot hold less than zero');
  return next;
}

/** A withdrawal cannot be more than what is saved (FR-061). */
export function canWithdraw(goal: Pick<Goal, 'savedMinor'>, amountMinor: number): boolean {
  return amountMinor > 0 && amountMinor <= goal.savedMinor;
}

/** Removing a contribution reverses it; it must not push the saved amount below zero. */
export function canRemoveContribution(
  goal: Pick<Goal, 'savedMinor'>,
  contribution: Pick<Contribution, 'direction' | 'amountMinor'>,
): boolean {
  return (
    goal.savedMinor + contributionDelta(contribution.direction, -contribution.amountMinor) >= 0
  );
}

/** The saved amount after removing a contribution. */
export function savedAfterRemoval(
  savedMinor: number,
  contribution: Pick<Contribution, 'direction' | 'amountMinor'>,
): number {
  return addMinor(savedMinor, contributionDelta(contribution.direction, -contribution.amountMinor));
}

export function isComplete(goal: Pick<Goal, 'savedMinor' | 'targetMinor'>): boolean {
  return goal.savedMinor >= goal.targetMinor;
}

/** Whole percent saved, rounded down, capped at 100 (FR-062). */
export function progressPercent(savedMinor: number, targetMinor: number): number {
  if (targetMinor <= 0) return 0;
  return Math.min(100, Math.floor((savedMinor * 100) / targetMinor));
}

/** What is still needed to reach the target; zero once reached. */
export function remainingMinor(goal: Pick<Goal, 'savedMinor' | 'targetMinor'>): number {
  return Math.max(0, subtractMinor(goal.targetMinor, goal.savedMinor));
}

/**
 * The `completedAt` to store: set when the goal reaches its target, kept while it stays reached,
 * and cleared when it drops below (FR-062).
 */
export function completedAtFor(
  savedMinor: number,
  targetMinor: number,
  existing: Date | null,
  now: Date,
): Date | null {
  if (savedMinor < targetMinor) return null;
  return existing ?? now;
}

/** Open goals first (soonest target date first, then by name), completed goals last. */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  return [...goals].sort((a, b) => {
    const doneA = a.completedAt ? 1 : 0;
    const doneB = b.completedAt ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;
    const dateA = a.targetDate ? a.targetDate.getTime() : Infinity;
    const dateB = b.targetDate ? b.targetDate.getTime() : Infinity;
    if (dateA !== dateB) return dateA < dateB ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
