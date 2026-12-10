import { addMinor, subtractMinor, sumMinor } from './money';

export type AccountType = 'cash' | 'bank' | 'card' | 'ewallet';

export const ACCOUNT_TYPES: readonly { type: AccountType; label: string }[] = [
  { type: 'cash', label: 'Cash' },
  { type: 'bank', label: 'Bank' },
  { type: 'card', label: 'Card' },
  { type: 'ewallet', label: 'E-wallet' },
];

export function accountTypeLabel(type: AccountType): string {
  return ACCOUNT_TYPES.find((t) => t.type === type)?.label ?? type;
}

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  openingBalanceMinor: number;
  balanceMinor: number;
  archived: boolean;
  createdAt: Date | null;
};

/** Accounts that appear in pickers and in the total (FR-021). */
export function activeAccounts<T extends { archived: boolean }>(accounts: readonly T[]): T[] {
  return accounts.filter((a) => !a.archived);
}

/** The total across non-archived accounts (FR-022). All accounts share one currency (D-006). */
export function totalBalance(
  accounts: readonly Pick<Account, 'balanceMinor' | 'archived'>[],
): number {
  return sumMinor(activeAccounts(accounts).map((a) => a.balanceMinor));
}

/**
 * Editing the opening balance shifts the current balance by the same amount, because the
 * balance is the opening balance plus the effect of every transaction (I-1).
 */
export function balanceAfterOpeningChange(
  balanceMinor: number,
  oldOpeningMinor: number,
  newOpeningMinor: number,
): number {
  return addMinor(balanceMinor, subtractMinor(newOpeningMinor, oldOpeningMinor));
}

/** An account or category that something refers to can be archived but not deleted (I-5). */
export function removalOptions(inUse: boolean): { canDelete: boolean; canArchive: true } {
  return { canDelete: !inUse, canArchive: true };
}
