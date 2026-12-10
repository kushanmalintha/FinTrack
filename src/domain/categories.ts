import type { CategoryColorKey } from '@/theme/tokens';

import type { CategoryIconKey } from './category-icons';
import type { CategoryKind } from './default-categories';

export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  archived: boolean;
  isDefault: boolean;
};

/** Categories of one kind, sorted by name. Archived ones are hidden unless asked for (FR-031). */
export function categoriesOfKind(
  categories: readonly Category[],
  kind: CategoryKind,
  options: { includeArchived?: boolean } = {},
): Category[] {
  return categories
    .filter((c) => c.kind === kind && (options.includeArchived || !c.archived))
    .sort((a, b) => a.name.localeCompare(b.name));
}
