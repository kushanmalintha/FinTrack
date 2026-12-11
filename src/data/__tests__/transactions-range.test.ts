import { getDocs, orderBy, where } from 'firebase/firestore';

import { getRangeTransactions } from '../transactions';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../write', () => ({ write: (op: () => unknown) => op() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(() => ({})),
  doc: jest.fn(),
  getDocs: jest.fn(),
  orderBy: jest.fn((field, dir) => ({ orderBy: [field, dir] })),
  query: jest.fn((...parts) => ({ parts })),
  where: jest.fn((field, op, value) => ({ where: [field, op, value] })),
  Timestamp: { fromDate: (d: Date) => ({ toDate: () => d }) },
}));

const range = { start: new Date(2026, 6, 1), endExclusive: new Date(2027, 0, 1) };

describe('getRangeTransactions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('queries only the date range, ordered by date, so no composite index is needed', async () => {
    (getDocs as jest.Mock).mockResolvedValue({ docs: [] });
    await getRangeTransactions('u', range);
    const fields = (where as jest.Mock).mock.calls.map((c) => c[0]);
    expect(fields).toEqual(['date', 'date']);
    expect((where as jest.Mock).mock.calls.map((c) => c[1])).toEqual(['>=', '<']);
    expect(orderBy).toHaveBeenCalledWith('date', 'desc');
  });

  it('maps the documents to transactions', async () => {
    (getDocs as jest.Mock).mockResolvedValue({
      docs: [
        {
          id: 't1',
          data: () => ({
            type: 'expense',
            amountMinor: 1500,
            accountId: 'a1',
            categoryId: 'c1',
            date: { toDate: () => new Date(2026, 11, 3) },
            note: '',
          }),
        },
      ],
    });
    const result = await getRangeTransactions('u', range);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: 't1',
      type: 'expense',
      amountMinor: 1500,
      categoryId: 'c1',
    });
  });
});
