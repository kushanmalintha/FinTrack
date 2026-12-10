import type { AccountType } from './accounts';

/**
 * The icons a user can pick for a category (D-021): one family only, MaterialCommunityIcons.
 * A category stores the key, never an image. Every key is checked against the icon font in a test.
 */
export const CATEGORY_ICONS = [
  // Food and drink
  'silverware-fork-knife',
  'coffee',
  'food-apple',
  'pizza',
  'hamburger',
  'glass-cocktail',
  'basket',
  'cart',
  // Transport and travel
  'bus',
  'car',
  'taxi',
  'train',
  'bike',
  'motorbike',
  'airplane',
  'gas-station',
  // Home and bills
  'home-city',
  'home',
  'lightning-bolt',
  'water',
  'fire',
  'wifi',
  'cellphone',
  'television',
  'hammer-wrench',
  'bed',
  // Health and learning
  'heart-pulse',
  'pill',
  'hospital-box',
  'dumbbell',
  'school',
  'book-open-variant',
  'laptop',
  // Shopping
  'shopping',
  'tshirt-crew',
  'hanger',
  'shoe-formal',
  'bag-personal',
  'tag-outline',
  'receipt',
  // Fun
  'movie-open',
  'gamepad-variant',
  'music',
  'camera',
  'ticket-confirmation',
  'palm-tree',
  'beach',
  // Family and giving
  'gift',
  'gift-open',
  'baby-carriage',
  'paw',
  'flower',
  'hand-heart',
  // Money
  'cash',
  'cash-multiple',
  'cash-plus',
  'briefcase',
  'percent',
  'bank',
  'bank-minus',
  'credit-card',
  'wallet',
  'piggy-bank',
  'chart-line',
  'sack',
  // Other
  'scissors-cutting',
  'umbrella',
  'dots-horizontal-circle',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICONS)[number];

export const FALLBACK_ICON: CategoryIconKey = 'dots-horizontal-circle';

export function isCategoryIcon(key: unknown): key is CategoryIconKey {
  return typeof key === 'string' && (CATEGORY_ICONS as readonly string[]).includes(key);
}

/** Icons for the four account types. Not user-selectable. */
export const ACCOUNT_TYPE_ICONS: Record<AccountType, string> = {
  cash: 'cash',
  bank: 'bank',
  card: 'credit-card',
  ewallet: 'wallet',
};
