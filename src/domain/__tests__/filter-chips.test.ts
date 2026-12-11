import { activeFilters } from '../filter-chips';

const accounts = [{ id: 'a1', name: 'Wallet' }];
const categories = [{ id: 'c1', name: 'Food' }];

describe('activeFilters', () => {
  it('is empty when nothing is filtered', () => {
    expect(activeFilters({}, accounts, categories)).toEqual([]);
  });

  it('labels each active filter in a fixed order', () => {
    expect(
      activeFilters({ categoryId: 'c1', accountId: 'a1', type: 'expense' }, accounts, categories),
    ).toEqual([
      { key: 'type', label: 'Expense' },
      { key: 'accountId', label: 'Wallet' },
      { key: 'categoryId', label: 'Food' },
    ]);
  });

  it('falls back to a generic label for an id that no longer exists', () => {
    expect(activeFilters({ accountId: 'gone', categoryId: 'gone' }, accounts, categories)).toEqual([
      { key: 'accountId', label: 'Account' },
      { key: 'categoryId', label: 'Category' },
    ]);
  });
});
