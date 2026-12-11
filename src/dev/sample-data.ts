/**
 * Development-only sample data (M3). Generates transactions through the real repository, so
 * balances stay correct (I-1). Only `DevTools` imports this, and `DevTools` is only required
 * when `__DEV__` is true, so release builds do not contain it.
 */
import {
  createTransaction,
  deleteTransaction,
  findTransactionIdsByNotePrefix,
} from '@/data/transactions';
import type { Account } from '@/domain/accounts';
import type { Category } from '@/domain/categories';
import type { TransactionFields } from '@/data/transactions';

export const SAMPLE_PREFIX = '[sample]';
export const SAMPLE_COUNT = 100;

/** A deterministic pseudo-random generator, so a run is reproducible. */
function lcg(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Builds `count` transactions over the last 120 days. Pure, so it can be tested. */
export function buildSampleTransactions(
  accounts: readonly Account[],
  categories: readonly Category[],
  now: Date,
  count = SAMPLE_COUNT,
  seed = 42,
): TransactionFields[] {
  const rand = lcg(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)];
  const usable = accounts.filter((a) => !a.archived);
  const expenseCategories = categories.filter((c) => c.kind === 'expense' && !c.archived);
  const incomeCategories = categories.filter((c) => c.kind === 'income' && !c.archived);
  if (usable.length === 0 || expenseCategories.length === 0 || incomeCategories.length === 0) {
    return [];
  }
  const result: TransactionFields[] = [];
  for (let i = 0; i < count; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - Math.floor(rand() * 120));
    date.setHours(Math.floor(rand() * 24), Math.floor(rand() * 60), 0, 0);
    if (date > now) date.setTime(now.getTime()); // never in the future
    const roll = rand();
    const note = `${SAMPLE_PREFIX} ${i + 1}`;
    if (roll < 0.1 && usable.length > 1) {
      const from = pick(usable);
      const to = pick(usable.filter((a) => a.id !== from.id));
      result.push({
        type: 'transfer',
        amountMinor: 100 * (1 + Math.floor(rand() * 200)),
        accountId: from.id,
        toAccountId: to.id,
        categoryId: null,
        date,
        note,
      });
    } else if (roll < 0.2) {
      result.push({
        type: 'income',
        amountMinor: 100 * (50 + Math.floor(rand() * 2000)),
        accountId: pick(usable).id,
        toAccountId: null,
        categoryId: pick(incomeCategories).id,
        date,
        note,
      });
    } else {
      result.push({
        type: 'expense',
        amountMinor: 100 + Math.floor(rand() * 20000),
        accountId: pick(usable).id,
        toAccountId: null,
        categoryId: pick(expenseCategories).id,
        date,
        note,
      });
    }
  }
  return result;
}

/** Creates the sample transactions one by one (they share account documents). */
export async function generateSampleData(
  uid: string,
  accounts: readonly Account[],
  categories: readonly Category[],
  onProgress: (done: number, total: number) => void,
): Promise<number> {
  const items = buildSampleTransactions(accounts, categories, new Date());
  for (let i = 0; i < items.length; i++) {
    await createTransaction(uid, items[i]);
    onProgress(i + 1, items.length);
  }
  return items.length;
}

/** Deletes every sample transaction, reversing its balance effect. */
export async function deleteSampleData(
  uid: string,
  onProgress: (done: number, total: number) => void,
): Promise<number> {
  const ids = await findTransactionIdsByNotePrefix(uid, SAMPLE_PREFIX);
  for (let i = 0; i < ids.length; i++) {
    await deleteTransaction(uid, ids[i]);
    onProgress(i + 1, ids.length);
  }
  return ids.length;
}
