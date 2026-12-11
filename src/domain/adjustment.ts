import type { AdjustmentDirection } from './transactions';

export type Adjustment = { direction: AdjustmentDirection; amountMinor: number };

/**
 * The adjustment that moves a stored balance to the real one (FR-046). Null when they already
 * match, in which case nothing is recorded.
 */
export function adjustmentFor(currentMinor: number, actualMinor: number): Adjustment | null {
  const difference = actualMinor - currentMinor;
  if (difference === 0) return null;
  return {
    direction: difference > 0 ? 'increase' : 'decrease',
    amountMinor: Math.abs(difference),
  };
}
