import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';

import { FALLBACK_ICON, isCategoryIcon, type CategoryIconKey } from '@/domain/category-icons';
import type { Category } from '@/domain/categories';
import { DEFAULT_CATEGORIES, type CategoryKind } from '@/domain/default-categories';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

import { hasBudgetForCategory } from './budgets';
import { db } from './firebase';
import { write } from './write';

export type CategoryFields = {
  name: string;
  kind: CategoryKind;
  icon: CategoryIconKey;
  color: CategoryColorKey;
};

const categoriesCollection = (uid: string) => collection(db, 'users', uid, 'categories');
const categoryDoc = (uid: string, id: string) => doc(db, 'users', uid, 'categories', id);

function toCategory(id: string, data: DocumentData): Category {
  const color = CATEGORY_COLOR_KEYS.includes(data.color) ? data.color : 'gray';
  return {
    id,
    name: data.name,
    kind: data.kind,
    icon: isCategoryIcon(data.icon) ? data.icon : FALLBACK_ICON,
    color,
    archived: data.archived === true,
    isDefault: data.isDefault === true,
  };
}

export function subscribeCategories(
  uid: string,
  onCategories: (categories: Category[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    categoriesCollection(uid),
    (snapshot) => onCategories(snapshot.docs.map((d) => toCategory(d.id, d.data()))),
    onError,
  );
}

export function createCategory(uid: string, fields: CategoryFields): Promise<void> {
  const ref = doc(categoriesCollection(uid));
  return write(() => setDoc(ref, { ...fields, archived: false, isDefault: false }));
}

/** The kind of a category cannot change, because that would move history between reports. */
export function updateCategory(
  uid: string,
  id: string,
  fields: Pick<CategoryFields, 'name' | 'icon' | 'color'>,
): Promise<void> {
  return write(() => updateDoc(categoryDoc(uid, id), fields));
}

export function setCategoryArchived(uid: string, id: string, archived: boolean): Promise<void> {
  return write(() => updateDoc(categoryDoc(uid, id), { archived }));
}

export function deleteCategory(uid: string, id: string): Promise<void> {
  return write(() => deleteDoc(categoryDoc(uid, id)));
}

/**
 * True when any transaction uses the category (I-5, FR-031). Loans use transactions, and budgets and recurring rules are checked here.
 */
export async function isCategoryInUse(uid: string, id: string): Promise<boolean> {
  const transactions = collection(db, 'users', uid, 'transactions');
  const result = await getDocs(query(transactions, where('categoryId', '==', id), limit(1)));
  if (!result.empty) return true;
  // A category with a budget or a recurring rule is archived, never deleted (I-5, M6, M8).
  if (await hasBudgetForCategory(uid, id)) return true;
  const rules = collection(db, 'users', uid, 'recurring');
  const byRule = await getDocs(query(rules, where('categoryId', '==', id), limit(1)));
  return !byRule.empty;
}

/**
 * Creates the default categories (FR-014) once. One transaction reads the profile, and only if
 * `defaultCategoriesSeeded` is not set, writes every category (fixed ids) and sets the flag.
 * Interrupted: nothing is written. Run twice: the second run sees the flag and does nothing.
 * Returns true when it created them.
 */
export function ensureDefaultCategories(uid: string): Promise<boolean> {
  const profileRef = doc(db, 'users', uid);
  return write(() =>
    runTransaction(db, async (tx) => {
      const profile = await tx.get(profileRef);
      if (!profile.exists() || profile.data().defaultCategoriesSeeded === true) {
        return false;
      }
      for (const category of DEFAULT_CATEGORIES) {
        tx.set(categoryDoc(uid, category.id), {
          name: category.name,
          kind: category.kind,
          icon: category.icon,
          color: category.color,
          archived: false,
          isDefault: true,
        });
      }
      tx.update(profileRef, { defaultCategoriesSeeded: true });
      return true;
    }),
  );
}
