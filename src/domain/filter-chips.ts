import { transactionTypeLabel, type TransactionFilter } from './transactions';

export type FilterKey = keyof TransactionFilter;

export type ActiveFilter = { key: FilterKey; label: string };

type Named = { id: string; name: string };

/**
 * The filters that are switched on, as labelled chips for the compact filter bar (NFR-009).
 * An id that no longer exists (for example a deleted category) falls back to a generic label.
 */
export function activeFilters(
  filter: TransactionFilter,
  accounts: readonly Named[],
  categories: readonly Named[],
): ActiveFilter[] {
  const chips: ActiveFilter[] = [];
  if (filter.type) chips.push({ key: 'type', label: transactionTypeLabel(filter.type) });
  if (filter.accountId) {
    chips.push({
      key: 'accountId',
      label: accounts.find((a) => a.id === filter.accountId)?.name ?? 'Account',
    });
  }
  if (filter.categoryId) {
    chips.push({
      key: 'categoryId',
      label: categories.find((c) => c.id === filter.categoryId)?.name ?? 'Category',
    });
  }
  return chips;
}
