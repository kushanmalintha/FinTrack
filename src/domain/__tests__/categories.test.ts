import { CATEGORY_COLOR_KEYS } from '@/theme/tokens';

import { CATEGORY_ICONS, isCategoryIcon } from '../category-icons';
import { categoriesOfKind, type Category } from '../categories';
import { DEFAULT_CATEGORIES } from '../default-categories';

describe('DEFAULT_CATEGORIES (FR-014)', () => {
  const names = (kind: 'income' | 'expense') =>
    DEFAULT_CATEGORIES.filter((c) => c.kind === kind).map((c) => c.name);

  it('has the 14 expense categories in the PRD', () => {
    expect(names('expense')).toEqual([
      'Food & Dining',
      'Groceries',
      'Transport',
      'Fuel',
      'Bills & Utilities',
      'Rent',
      'Health',
      'Education',
      'Shopping',
      'Entertainment',
      'Travel',
      'Gifts & Family',
      'Bank charges',
      'Other',
    ]);
  });

  it('has the 5 income categories in the PRD', () => {
    expect(names('income')).toEqual([
      'Salary',
      'Business',
      'Interest',
      'Gifts received',
      'Other income',
    ]);
  });

  it('has unique, stable ids that start with "default-"', () => {
    const ids = DEFAULT_CATEGORIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^default-[a-z-]+$/.test(id))).toBe(true);
  });

  it('gives every category an icon from the picker list and a valid colour', () => {
    for (const category of DEFAULT_CATEGORIES) {
      expect(isCategoryIcon(category.icon)).toBe(true);
      expect(CATEGORY_COLOR_KEYS).toContain(category.color);
    }
  });
});

describe('CATEGORY_ICONS', () => {
  it('has no duplicates', () => {
    expect(new Set(CATEGORY_ICONS).size).toBe(CATEGORY_ICONS.length);
  });

  it('only contains icons that exist in MaterialCommunityIcons (D-021)', () => {
    const glyphs = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json');
    const missing = CATEGORY_ICONS.filter((key) => !(key in glyphs));
    expect(missing).toEqual([]);
  });

  it('rejects unknown keys', () => {
    expect(isCategoryIcon('not-an-icon')).toBe(false);
    expect(isCategoryIcon(undefined)).toBe(false);
  });
});

describe('categoriesOfKind', () => {
  const make = (over: Partial<Category>): Category => ({
    id: 'x',
    name: 'X',
    kind: 'expense',
    icon: 'cart',
    color: 'green',
    archived: false,
    isDefault: false,
    ...over,
  });
  const list = [
    make({ id: '1', name: 'Zoo' }),
    make({ id: '2', name: 'Apples' }),
    make({ id: '3', name: 'Old', archived: true }),
    make({ id: '4', name: 'Pay', kind: 'income' }),
  ];

  it('filters by kind, hides archived and sorts by name', () => {
    expect(categoriesOfKind(list, 'expense').map((c) => c.name)).toEqual(['Apples', 'Zoo']);
    expect(categoriesOfKind(list, 'income').map((c) => c.name)).toEqual(['Pay']);
  });

  it('can include archived categories', () => {
    expect(categoriesOfKind(list, 'expense', { includeArchived: true })).toHaveLength(3);
  });
});
