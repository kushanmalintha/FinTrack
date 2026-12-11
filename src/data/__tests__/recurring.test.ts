import { where } from 'firebase/firestore';

import { CATCH_UP_CAP, catchUpRule, runCatchUp, setRuleActive } from '../recurring';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../write', () => ({ write: (op: () => unknown) => op() }));

/**
 * A small in-memory Firestore: documents by path, a version per document, and transactions that
 * retry when a document they read has changed, like the real optimistic concurrency. That is
 * what makes the "two devices" test meaningful.
 */
jest.mock('firebase/firestore', () => {
  const store = new Map<string, { data: { [key: string]: unknown }; version: number }>();
  let nextId = 1;
  class FakeTimestamp {
    d: Date;
    constructor(d: Date) {
      this.d = d;
    }
    toDate() {
      return this.d;
    }
  }
  const isInc = (v: unknown): v is { inc: number } =>
    typeof v === 'object' && v !== null && 'inc' in v;
  const ref = (path: string) => ({ path });
  return {
    __store: store,
    __reset: () => {
      store.clear();
      nextId = 1;
    },
    collection: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
    doc: (first: { path?: string }, ...rest: string[]) =>
      first.path !== undefined
        ? ref(rest.length ? [first.path, ...rest].join('/') : `${first.path}/auto${nextId++}`)
        : ref(rest.join('/')),
    where: jest.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
    query: (coll: { path: string }, ...constraints: unknown[]) => ({ coll, constraints }),
    getDocs: async (q: {
      coll: { path: string };
      constraints: { field: string; op: string; value: FakeTimestamp }[];
    }) => {
      const docs = [...store.entries()]
        .filter(
          ([path]) =>
            path.startsWith(`${q.coll.path}/`) && !path.slice(q.coll.path.length + 1).includes('/'),
        )
        .filter(([, v]) =>
          q.constraints.every(
            (c) =>
              (v.data[c.field] as FakeTimestamp).toDate().getTime() <= c.value.toDate().getTime(),
          ),
        )
        .map(([path, v]) => ({ id: path.split('/').pop(), data: () => v.data }));
      return { docs, empty: docs.length === 0 };
    },
    onSnapshot: jest.fn(),
    deleteDoc: jest.fn(),
    limit: jest.fn(),
    writeBatch: jest.fn(),
    increment: (n: number) => ({ inc: n }),
    serverTimestamp: () => 'SERVER_TIME',
    Timestamp: { fromDate: (d: Date) => new FakeTimestamp(d) },
    runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<unknown>) => {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const reads = new Map<string, number>();
        const writes: (() => void)[] = [];
        const tx = {
          get: async (r: { path: string }) => {
            const entry = store.get(r.path);
            reads.set(r.path, entry?.version ?? 0);
            return {
              exists: () => !!entry,
              data: () => entry?.data,
              id: r.path.split('/').pop(),
              ref: r,
            };
          },
          set: (r: { path: string }, data: { [key: string]: unknown }) =>
            writes.push(() =>
              store.set(r.path, {
                data: { ...data },
                version: (store.get(r.path)?.version ?? 0) + 1,
              }),
            ),
          update: (r: { path: string }, data: { [key: string]: unknown }) =>
            writes.push(() => {
              const entry = store.get(r.path);
              if (!entry) throw new Error(`update of missing ${r.path}`);
              const next = { ...entry.data };
              for (const [k, v] of Object.entries(data)) {
                next[k] = isInc(v) ? (next[k] as number) + v.inc : v;
              }
              store.set(r.path, { data: next, version: entry.version + 1 });
            }),
        };
        const value = await fn(tx);
        // Let another caller interleave between the reads and the commit.
        await Promise.resolve();
        const stale = [...reads].some(([path, v]) => (store.get(path)?.version ?? 0) !== v);
        if (stale) continue;
        writes.forEach((w) => w());
        return value;
      }
      throw new Error('too much contention');
    },
  };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fake = require('firebase/firestore') as {
  __store: Map<string, { data: Record<string, any>; version: number }>;
  __reset: () => void;
  Timestamp: { fromDate: (d: Date) => unknown };
};

const ts = (y: number, m: number, d: number) => fake.Timestamp.fromDate(new Date(y, m - 1, d));
const ruleKey = 'users/u/recurring/r1';

function seed(over: Record<string, unknown> = {}, accountBalance = 100000) {
  fake.__reset();
  fake.__store.set('users/u/accounts/a1', { data: { balanceMinor: accountBalance }, version: 1 });
  fake.__store.set('users/u/categories/c1', { data: { name: 'Rent' }, version: 1 });
  fake.__store.set(ruleKey, {
    version: 1,
    data: {
      type: 'expense',
      amountMinor: 5000,
      accountId: 'a1',
      categoryId: 'c1',
      frequency: 'monthly',
      startDate: ts(2026, 1, 31),
      nextDueDate: ts(2026, 1, 31),
      reminderDaysBefore: 1,
      active: true,
      ...over,
    },
  });
}

const transactionIds = () =>
  [...fake.__store.keys()]
    .filter((k) => k.startsWith('users/u/transactions/'))
    .map((k) => k.split('/').pop())
    .sort();
const balance = () => fake.__store.get('users/u/accounts/a1')?.data.balanceMinor;
const nextDue = () => (fake.__store.get(ruleKey)?.data.nextDueDate as { toDate(): Date }).toDate();
const day = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const APR_30 = new Date(2026, 3, 30);

describe('catch-up (FR-071, I-4)', () => {
  beforeEach(() => seed());

  it('creates every missed occurrence once, moves the balance and advances the rule', async () => {
    const result = await catchUpRule('u', 'r1', APR_30);
    expect(transactionIds()).toEqual([
      'r1_2026-01-31',
      'r1_2026-02-28',
      'r1_2026-03-31',
      'r1_2026-04-30',
    ]);
    expect(result.created).toHaveLength(4);
    expect(balance()).toBe(100000 - 4 * 5000);
    expect(day(nextDue())).toBe('2026-5-31');
  });

  it('writes the type, category, rule id, refundedMinor and the due date', async () => {
    await catchUpRule('u', 'r1', new Date(2026, 0, 31));
    const doc = fake.__store.get('users/u/transactions/r1_2026-01-31')?.data;
    expect(doc).toMatchObject({
      type: 'expense',
      amountMinor: 5000,
      accountId: 'a1',
      categoryId: 'c1',
      recurringRuleId: 'r1',
      refundedMinor: 0,
      note: '',
    });
    expect(day((doc?.date as { toDate(): Date }).toDate())).toBe('2026-1-31');
  });

  it('an income raises the balance and has no refundedMinor', async () => {
    seed({ type: 'income' });
    await catchUpRule('u', 'r1', new Date(2026, 0, 31));
    expect(balance()).toBe(105000);
    expect(fake.__store.get('users/u/transactions/r1_2026-01-31')?.data).not.toHaveProperty(
      'refundedMinor',
    );
  });

  it('running it twice creates nothing the second time', async () => {
    await catchUpRule('u', 'r1', APR_30);
    const second = await catchUpRule('u', 'r1', APR_30);
    expect(second.created).toHaveLength(0);
    expect(transactionIds()).toHaveLength(4);
    expect(balance()).toBe(80000);
  });

  it('two devices running at the same time create each occurrence once', async () => {
    const [a, b] = await Promise.all([
      catchUpRule('u', 'r1', APR_30),
      catchUpRule('u', 'r1', APR_30),
    ]);
    expect(a.created.length + b.created.length).toBe(4);
    expect(transactionIds()).toHaveLength(4);
    expect(balance()).toBe(80000);
    expect(day(nextDue())).toBe('2026-5-31');
  });

  it('repairs a rule whose occurrence already exists by advancing without a duplicate', async () => {
    fake.__store.set('users/u/transactions/r1_2026-01-31', {
      data: { type: 'expense' },
      version: 1,
    });
    const result = await catchUpRule('u', 'r1', new Date(2026, 0, 31));
    expect(result.created).toHaveLength(0);
    expect(balance()).toBe(100000);
    expect(day(nextDue())).toBe('2026-2-28');
  });

  it('does nothing before the first due date', async () => {
    const result = await catchUpRule('u', 'r1', new Date(2026, 0, 30));
    expect(result.created).toHaveLength(0);
    expect(transactionIds()).toHaveLength(0);
  });

  it('skips a paused rule and an ended rule', async () => {
    seed({ active: false });
    await catchUpRule('u', 'r1', APR_30);
    expect(transactionIds()).toHaveLength(0);
    seed({ endDate: ts(2026, 1, 1) });
    await catchUpRule('u', 'r1', APR_30);
    expect(transactionIds()).toHaveLength(0);
  });

  it('stops at the end date', async () => {
    seed({ endDate: ts(2026, 2, 28) });
    await catchUpRule('u', 'r1', APR_30);
    expect(transactionIds()).toEqual(['r1_2026-01-31', 'r1_2026-02-28']);
  });

  it('leaves the rule untouched when its account is gone', async () => {
    fake.__store.delete('users/u/accounts/a1');
    const result = await catchUpRule('u', 'r1', APR_30);
    expect(result.needsAttention).toEqual(['r1']);
    expect(transactionIds()).toHaveLength(0);
    expect(day(nextDue())).toBe('2026-1-31');
  });

  it('leaves the rule untouched when its category is gone', async () => {
    fake.__store.delete('users/u/categories/c1');
    const result = await catchUpRule('u', 'r1', APR_30);
    expect(result.needsAttention).toEqual(['r1']);
    expect(transactionIds()).toHaveLength(0);
    expect(balance()).toBe(100000);
  });

  it('creates at most the cap in one run and carries on in the next', async () => {
    seed({ frequency: 'weekly', startDate: ts(2018, 1, 1), nextDueDate: ts(2018, 1, 1) });
    const first = await catchUpRule('u', 'r1', new Date(2026, 11, 31));
    expect(first.created).toHaveLength(CATCH_UP_CAP);
    const second = await catchUpRule('u', 'r1', new Date(2026, 11, 31));
    expect(second.created.length).toBeGreaterThan(0);
  });
});

describe('runCatchUp', () => {
  beforeEach(() => seed());

  it('queries by nextDueDate only, so no composite index is needed', async () => {
    await runCatchUp('u', APR_30);
    const calls = (where as jest.Mock).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe('nextDueDate');
    expect(calls[0][1]).toBe('<=');
  });

  it('catches up every due rule and ignores paused ones', async () => {
    fake.__store.set('users/u/recurring/r2', {
      version: 1,
      data: { ...fake.__store.get(ruleKey)!.data, active: false },
    });
    const result = await runCatchUp('u', APR_30);
    expect(result.created).toHaveLength(4);
    expect(result.created.every((c) => c.ruleId === 'r1')).toBe(true);
  });

  it('a second run right after creates nothing', async () => {
    await runCatchUp('u', APR_30);
    const again = await runCatchUp('u', APR_30);
    expect(again.created).toHaveLength(0);
    expect(transactionIds()).toHaveLength(4);
  });

  it('two overlapping runs on one device share a single run', async () => {
    const [a, b] = await Promise.all([runCatchUp('u', APR_30), runCatchUp('u', APR_30)]);
    expect(a).toBe(b);
    expect(transactionIds()).toHaveLength(4);
  });
});

describe('setRuleActive', () => {
  it('pausing only clears the active flag', async () => {
    seed();
    await setRuleActive('u', 'r1', false);
    expect(fake.__store.get(ruleKey)?.data.active).toBe(false);
    expect(day(nextDue())).toBe('2026-1-31');
  });

  it('resuming skips what fell due while paused', async () => {
    seed({ active: false });
    await setRuleActive('u', 'r1', true, new Date(2026, 3, 15));
    expect(fake.__store.get(ruleKey)?.data.active).toBe(true);
    expect(day(nextDue())).toBe('2026-4-30');
    await catchUpRule('u', 'r1', new Date(2026, 3, 15));
    expect(transactionIds()).toHaveLength(0);
  });

  it('resuming never moves the next due date backwards', async () => {
    seed({ active: false, nextDueDate: ts(2026, 9, 30) });
    await setRuleActive('u', 'r1', true, new Date(2026, 3, 15));
    expect(day(nextDue())).toBe('2026-9-30');
  });
});
