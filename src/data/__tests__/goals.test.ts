import { getDocs, orderBy, runTransaction } from 'firebase/firestore';

import { createContribution, deleteContribution, getContributions, updateGoal } from '../goals';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../write', () => ({ write: (op: () => unknown) => op() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db, ...path: string[]) => ({ path: path.join('/') })),
  doc: jest.fn((parent: { path?: string }, ...rest: string[]) => ({
    path: [parent.path ?? 'root', ...rest].join('/'),
    id: rest[rest.length - 1] ?? 'new',
  })),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  orderBy: jest.fn((field, dir) => ({ orderBy: [field, dir] })),
  query: jest.fn((...parts) => ({ parts })),
  runTransaction: jest.fn(),
  serverTimestamp: jest.fn(() => 'SERVER_TIME'),
  writeBatch: jest.fn(),
  Timestamp: {
    fromDate: (d: Date) => d,
  },
}));

const goalData = (saved: number, target = 10000, completedAt: unknown = null) => ({
  name: 'Laptop',
  targetMinor: target,
  savedMinor: saved,
  completedAt,
});

/** Runs the transaction callback against a fake transaction and returns what it wrote. */
function fakeTx(docs: Record<string, unknown>) {
  const sets: [{ path: string }, unknown][] = [];
  const updates: [{ path: string }, Record<string, unknown>][] = [];
  const deletes: { path: string }[] = [];
  const tx = {
    get: jest.fn(async (ref: { path: string }) => {
      const data = docs[ref.path.split('/').slice(-1)[0]];
      return {
        exists: () => data !== undefined,
        data: () => data,
        id: ref.path.split('/').pop(),
        ref,
      };
    }),
    set: (ref: { path: string }, data: unknown) => sets.push([ref, data]),
    update: (ref: { path: string }, data: Record<string, unknown>) => updates.push([ref, data]),
    delete: (ref: { path: string }) => deletes.push(ref),
  };
  (runTransaction as jest.Mock).mockImplementation((_db, fn) => fn(tx));
  return { sets, updates, deletes };
}

const date = new Date(2026, 11, 11);

describe('createContribution (I-2)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('writes the contribution and the new saved amount in one transaction', async () => {
    const out = fakeTx({ g1: goalData(2000) });
    await createContribution('u', 'g1', { direction: 'add', amountMinor: 1500, date, note: '' });
    expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(out.sets).toHaveLength(1);
    expect(out.sets[0][1]).toMatchObject({ amountMinor: 1500, direction: 'add' });
    expect(out.updates[0][1]).toMatchObject({ savedMinor: 3500, completedAt: null });
  });

  it('marks the goal complete when the target is reached', async () => {
    const out = fakeTx({ g1: goalData(9000) });
    await createContribution('u', 'g1', { direction: 'add', amountMinor: 1000, date, note: '' });
    expect(out.updates[0][1]).toMatchObject({ savedMinor: 10000, completedAt: 'SERVER_TIME' });
  });

  it('reopens the goal when a withdrawal drops it below the target', async () => {
    const out = fakeTx({ g1: goalData(10000, 10000, new Date(2026, 0, 1)) });
    await createContribution('u', 'g1', { direction: 'withdraw', amountMinor: 1, date, note: '' });
    expect(out.updates[0][1]).toMatchObject({ savedMinor: 9999, completedAt: null });
  });

  it('refuses to withdraw more than is saved and writes nothing', async () => {
    const out = fakeTx({ g1: goalData(500) });
    await expect(
      createContribution('u', 'g1', { direction: 'withdraw', amountMinor: 501, date, note: '' }),
    ).rejects.toThrow(/cannot withdraw more/);
    expect(out.sets).toHaveLength(0);
    expect(out.updates).toHaveLength(0);
  });

  it('fails when the goal is gone', async () => {
    fakeTx({});
    await expect(
      createContribution('u', 'g1', { direction: 'add', amountMinor: 1, date, note: '' }),
    ).rejects.toThrow(/no longer exists/);
  });
});

describe('deleteContribution (I-2)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('deletes an add and lowers the saved amount, clearing completion', async () => {
    const out = fakeTx({
      g1: goalData(10000, 10000, new Date(2026, 0, 1)),
      c1: { amountMinor: 1000, direction: 'add', date, note: '' },
    });
    await deleteContribution('u', 'g1', 'c1');
    expect(out.deletes).toHaveLength(1);
    expect(out.updates[0][1]).toMatchObject({ savedMinor: 9000, completedAt: null });
  });

  it('deletes a withdrawal and raises the saved amount', async () => {
    const out = fakeTx({
      g1: goalData(0),
      c1: { amountMinor: 700, direction: 'withdraw', date, note: '' },
    });
    await deleteContribution('u', 'g1', 'c1');
    expect(out.updates[0][1]).toMatchObject({ savedMinor: 700 });
  });

  it('refuses when the saved amount would go below zero', async () => {
    const out = fakeTx({
      g1: goalData(300),
      c1: { amountMinor: 1000, direction: 'add', date, note: '' },
    });
    await expect(deleteContribution('u', 'g1', 'c1')).rejects.toThrow(/less than zero/);
    expect(out.deletes).toHaveLength(0);
  });
});

describe('updateGoal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('recomputes completion when the target changes', async () => {
    const out = fakeTx({ g1: goalData(5000) });
    await updateGoal('u', 'g1', { name: 'Phone', targetMinor: 5000, targetDate: null });
    expect(out.updates[0][1]).toMatchObject({ targetMinor: 5000, completedAt: 'SERVER_TIME' });
  });
});

describe('getContributions', () => {
  it('orders by date descending on the subcollection (single field, no composite index)', async () => {
    (getDocs as jest.Mock).mockResolvedValue({ docs: [] });
    await getContributions('u', 'g1');
    expect(orderBy).toHaveBeenCalledWith('date', 'desc');
  });
});
