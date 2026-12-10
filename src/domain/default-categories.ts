import type { CategoryColorKey } from '@/theme/tokens';

import type { CategoryIconKey } from './category-icons';

export type CategoryKind = 'income' | 'expense';

export type DefaultCategory = {
  /** Fixed document id, so seeding twice can never create duplicates. */
  id: string;
  kind: CategoryKind;
  name: string;
  icon: CategoryIconKey;
  color: CategoryColorKey;
};

/** The default categories from FR-014, with an icon and a colour each. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  {
    id: 'default-food-dining',
    kind: 'expense',
    name: 'Food & Dining',
    icon: 'silverware-fork-knife',
    color: 'orange',
  },
  { id: 'default-groceries', kind: 'expense', name: 'Groceries', icon: 'cart', color: 'green' },
  { id: 'default-transport', kind: 'expense', name: 'Transport', icon: 'bus', color: 'blue' },
  { id: 'default-fuel', kind: 'expense', name: 'Fuel', icon: 'gas-station', color: 'amber' },
  {
    id: 'default-bills-utilities',
    kind: 'expense',
    name: 'Bills & Utilities',
    icon: 'lightning-bolt',
    color: 'indigo',
  },
  { id: 'default-rent', kind: 'expense', name: 'Rent', icon: 'home-city', color: 'teal' },
  { id: 'default-health', kind: 'expense', name: 'Health', icon: 'heart-pulse', color: 'red' },
  { id: 'default-education', kind: 'expense', name: 'Education', icon: 'school', color: 'purple' },
  { id: 'default-shopping', kind: 'expense', name: 'Shopping', icon: 'shopping', color: 'pink' },
  {
    id: 'default-entertainment',
    kind: 'expense',
    name: 'Entertainment',
    icon: 'movie-open',
    color: 'indigo',
  },
  { id: 'default-travel', kind: 'expense', name: 'Travel', icon: 'airplane', color: 'blue' },
  {
    id: 'default-gifts-family',
    kind: 'expense',
    name: 'Gifts & Family',
    icon: 'gift',
    color: 'purple',
  },
  {
    id: 'default-bank-charges',
    kind: 'expense',
    name: 'Bank charges',
    icon: 'bank-minus',
    color: 'gray',
  },
  {
    id: 'default-other',
    kind: 'expense',
    name: 'Other',
    icon: 'dots-horizontal-circle',
    color: 'gray',
  },
  { id: 'default-salary', kind: 'income', name: 'Salary', icon: 'cash-multiple', color: 'green' },
  { id: 'default-business', kind: 'income', name: 'Business', icon: 'briefcase', color: 'blue' },
  { id: 'default-interest', kind: 'income', name: 'Interest', icon: 'percent', color: 'teal' },
  {
    id: 'default-gifts-received',
    kind: 'income',
    name: 'Gifts received',
    icon: 'gift-open',
    color: 'pink',
  },
  {
    id: 'default-other-income',
    kind: 'income',
    name: 'Other income',
    icon: 'cash-plus',
    color: 'gray',
  },
];
