import { subscribeProfile } from '../users';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../write', () => ({ write: (op: () => unknown) => op() }));

type Snapshot = {
  exists: () => boolean;
  metadata: { hasPendingWrites: boolean };
  data: () => Record<string, unknown>;
};
let emit: (snapshot: Snapshot) => void = () => {};

jest.mock('firebase/firestore', () => ({
  doc: () => ({}),
  serverTimestamp: () => 'now',
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  onSnapshot: (_ref: unknown, _options: unknown, next: (s: Snapshot) => void) => {
    emit = next;
    return () => {};
  },
}));

const data = (over: Record<string, unknown> = {}) => ({
  displayName: 'A',
  currency: 'LKR',
  currencyExponent: 2,
  budgetStartDay: 1,
  themePreference: 'system',
  onboardingComplete: true,
  ...over,
});
const snap = (pending: boolean, over: Record<string, unknown> = {}, exists = true): Snapshot => ({
  exists: () => exists,
  metadata: { hasPendingWrites: pending },
  data: () => data(over),
});

describe('subscribeProfile', () => {
  it('ignores a profile creation until the server confirms it', () => {
    const seen: (string | null)[] = [];
    subscribeProfile(
      'u',
      (p) => seen.push(p ? p.displayName : null),
      () => {},
    );
    emit(snap(true));
    expect(seen).toEqual([null]);
    emit(snap(false));
    expect(seen).toEqual([null, 'A']);
  });

  it('keeps reporting the profile while an edit waits for the server', () => {
    const seen: (string | null)[] = [];
    subscribeProfile(
      'u',
      (p) => seen.push(p ? p.themePreference : null),
      () => {},
    );
    emit(snap(false));
    emit(snap(true, { themePreference: 'dark' }));
    emit(snap(false, { themePreference: 'dark' }));
    expect(seen).toEqual(['system', 'dark', 'dark']);
  });

  it('reports a missing profile', () => {
    const seen: unknown[] = [];
    subscribeProfile(
      'u',
      (p) => seen.push(p),
      () => {},
    );
    emit(snap(false, {}, false));
    expect(seen).toEqual([null]);
  });
});
