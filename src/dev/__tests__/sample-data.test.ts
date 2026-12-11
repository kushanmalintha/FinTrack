import type { Account } from '@/domain/accounts';
import type { Category } from '@/domain/categories';
import { balanceDeltas } from '@/domain/transactions';

import { buildSampleTransactions, SAMPLE_PREFIX } from '../sample-data';

jest.mock('@/data/transactions', () => ({}));

const account = (id: string, archived = false): Account => ({
  id,
  name: id,
  type: 'cash',
  openingBalanceMinor: 0,
  balanceMinor: 0,
  archived,
  createdAt: null,
});
const category = (id: string, kind: 'income' | 'expense'): Category => ({
  id,
  name: id,
  kind,
  icon: 'cart',
  color: 'green',
  archived: false,
  isDefault: false,
});

const accounts = [account('a'), account('b'), account('old', true)];
const categories = [category('food', 'expense'), category('pay', 'income')];
const now = new Date(2027, 5, 15, 12);

describe('buildSampleTransactions', () => {
  const items = buildSampleTransactions(accounts, categories, now);

  it('creates 100 valid, tagged transactions in the last 120 days', () => {
    expect(items).toHaveLength(100);
    for (const tx of items) {
      expect(tx.note.startsWith(SAMPLE_PREFIX)).toBe(true);
      expect(Number.isInteger(tx.amountMinor) && tx.amountMinor > 0).toBe(true);
      expect(tx.date <= now).toBe(true);
      expect(now.getTime() - tx.date.getTime()).toBeLessThan(121 * 24 * 3600 * 1000);
      expect(() => balanceDeltas(tx)).not.toThrow();
    }
  });

  it('never uses an archived account, and transfers use two different accounts', () => {
    expect(items.every((t) => t.accountId !== 'old' && t.toAccountId !== 'old')).toBe(true);
    for (const t of items.filter((x) => x.type === 'transfer')) {
      expect(t.toAccountId).not.toBe(t.accountId);
      expect(t.categoryId).toBeNull();
    }
  });

  it('mixes all three types and matches categories to the type', () => {
    expect(new Set(items.map((t) => t.type))).toEqual(new Set(['expense', 'income', 'transfer']));
    for (const t of items.filter((x) => x.type === 'income')) expect(t.categoryId).toBe('pay');
    for (const t of items.filter((x) => x.type === 'expense')) expect(t.categoryId).toBe('food');
  });

  it('is reproducible and returns nothing without accounts or categories', () => {
    expect(buildSampleTransactions(accounts, categories, now)).toEqual(items);
    expect(buildSampleTransactions([], categories, now)).toEqual([]);
    expect(buildSampleTransactions(accounts, [], now)).toEqual([]);
  });
});
