import { getDocs, orderBy, where } from 'firebase/firestore';

import { getPeriodSpent } from '../budgets';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../write', () => ({ write: (op: () => unknown) => op() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(() => ({})),
  deleteDoc: jest.fn(),
  doc: jest.fn(),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  orderBy: jest.fn((field, dir) => ({ orderBy: [field, dir] })),
  query: jest.fn((...parts) => ({ parts })),
  runTransaction: jest.fn(),
  where: jest.fn((field, op, value) => ({ where: [field, op, value] })),
  Timestamp: { fromDate: (d: Date) => d },
}));

const range = { start: new Date(2026, 11, 1), endExclusive: new Date(2027, 0, 1) };

function tx(type: string, amountMinor: number, categoryId: string) {
  return {
    id: type + amountMinor,
    data: () => ({ type, amountMinor, categoryId, accountId: 'a' }),
  };
}

describe('getPeriodSpent', () => {
  beforeEach(() => jest.clearAllMocks());

  it('orders a category query by date descending, the shape the composite index serves', async () => {
    (getDocs as jest.Mock).mockResolvedValue({ docs: [] });
    await getPeriodSpent('u', 'ent', range);
    expect(where).toHaveBeenCalledWith('categoryId', '==', 'ent');
    expect(orderBy).toHaveBeenCalledWith('date', 'desc');
  });

  it('adds expenses and subtracts refunds', async () => {
    (getDocs as jest.Mock).mockResolvedValue({
      docs: [tx('expense', 30000, 'ent'), tx('expense', 25000, 'ent'), tx('refund', 5000, 'ent')],
    });
    expect(await getPeriodSpent('u', 'ent', range)).toBe(50000);
  });

  it('sums every expense for the overall budget', async () => {
    (getDocs as jest.Mock).mockResolvedValue({
      docs: [tx('expense', 100, 'a'), tx('expense', 200, 'b'), tx('refund', 50, 'b')],
    });
    expect(await getPeriodSpent('u', null, range)).toBe(250);
  });
});
