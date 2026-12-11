import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { readFileSync } from 'fs';
import { planDeletion, type DeletionSnapshot } from '../../src/domain/account-deletion';
import { DEFAULT_CATEGORIES } from '../../src/domain/default-categories';
import { resolve } from 'path';

// Denied writes are expected in these tests; keep the SDK from logging each one.
setLogLevel('error');

let env: RulesTestEnvironment;

const ALICE = 'alice';
const BOB = 'bob';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'fintrack-rules-test',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8'),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const alice = () => env.authenticatedContext(ALICE).firestore();
const bob = () => env.authenticatedContext(BOB).firestore();
const anon = () => env.unauthenticatedContext().firestore();

const today = () => Timestamp.fromDate(new Date('2026-12-10T00:00:00Z'));

// ---------- Valid document builders (one per collection) ----------

const profile = (over: Record<string, unknown> = {}) => ({
  displayName: 'Alice',
  currency: 'LKR',
  currencyExponent: 2,
  budgetStartDay: 1,
  themePreference: 'system',
  onboardingComplete: true,
  createdAt: serverTimestamp(),
  ...over,
});

const account = (over: Record<string, unknown> = {}) => ({
  name: 'Wallet',
  type: 'cash',
  openingBalanceMinor: 10000,
  balanceMinor: 10000,
  archived: false,
  createdAt: serverTimestamp(),
  ...over,
});

const category = (over: Record<string, unknown> = {}) => ({
  name: 'Groceries',
  kind: 'expense',
  icon: 'cart',
  color: 'green',
  archived: false,
  isDefault: true,
  ...over,
});

const txBase = (type: string) => ({
  type,
  amountMinor: 2500,
  accountId: 'acc1',
  date: today(),
  note: '',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const transactions: Record<string, Record<string, unknown>> = {
  income: { ...txBase('income'), categoryId: 'cat1' },
  expense: { ...txBase('expense'), categoryId: 'cat1', refundedMinor: 0 },
  transfer: { ...txBase('transfer'), toAccountId: 'acc2' },
  adjustment: { ...txBase('adjustment'), direction: 'increase' },
  refund: { ...txBase('refund'), refundOfId: 'tx1', categoryId: 'cat1' },
  loan: { ...txBase('loan'), loanId: 'loan1' },
  loanRepayment: { ...txBase('loanRepayment'), loanId: 'loan1' },
};

const budget = (over: Record<string, unknown> = {}) => ({
  categoryId: 'cat1',
  limitMinor: 50000,
  ...over,
});

const goal = (over: Record<string, unknown> = {}) => ({
  name: 'Laptop',
  targetMinor: 300000,
  savedMinor: 0,
  ...over,
});

const contribution = (over: Record<string, unknown> = {}) => ({
  amountMinor: 1000,
  direction: 'add',
  date: today(),
  note: '',
  ...over,
});

const recurring = (over: Record<string, unknown> = {}) => ({
  type: 'expense',
  amountMinor: 9900,
  accountId: 'acc1',
  categoryId: 'cat1',
  frequency: 'monthly',
  startDate: today(),
  nextDueDate: today(),
  reminderDaysBefore: 2,
  active: true,
  ...over,
});

const loan = (over: Record<string, unknown> = {}) => ({
  counterparty: 'Sam',
  kind: 'lent',
  principalMinor: 20000,
  repaidMinor: 0,
  accountId: 'acc1',
  date: today(),
  note: '',
  status: 'open',
  createdAt: serverTimestamp(),
  ...over,
});

/** Every collection under users/{uid} with a valid sample document. */
const collections: Array<[string, () => Record<string, unknown>]> = [
  ['accounts', account],
  ['categories', category],
  ['transactions', () => transactions.income],
  ['goals', goal],
  ['recurring', recurring],
];

const path = (uid: string, collection: string) => `users/${uid}/${collection}/doc1`;

/** Writes a document with rules disabled, to set up update and delete tests. */
async function seed(docPath: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), docPath), data);
  });
}

const plain = (data: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, k === 'createdAt' || k === 'updatedAt' ? today() : v]),
  );

// ---------- Access control ----------

describe('access control', () => {
  it('lets a user create and read their own profile', async () => {
    const ref = doc(alice(), `users/${ALICE}`);
    await assertSucceeds(setDoc(ref, profile()));
    await assertSucceeds(getDoc(ref));
  });

  it('denies another user reading or writing a profile', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    await assertFails(getDoc(doc(bob(), `users/${ALICE}`)));
    await assertFails(setDoc(doc(bob(), `users/${ALICE}`), profile()));
  });

  it('denies a signed-out user everything', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    await assertFails(getDoc(doc(anon(), `users/${ALICE}`)));
    await assertFails(setDoc(doc(anon(), `users/${ALICE}`), profile()));
  });

  it.each(collections)('lets the owner write and read %s', async (collection, build) => {
    const ref = doc(alice(), path(ALICE, collection));
    await assertSucceeds(setDoc(ref, build()));
    await assertSucceeds(getDoc(ref));
  });

  it.each(collections)(
    'denies another user and signed-out access to %s',
    async (collection, build) => {
      await seed(path(ALICE, collection), plain(build()));
      await assertFails(getDoc(doc(bob(), path(ALICE, collection))));
      await assertFails(setDoc(doc(bob(), path(ALICE, collection)), build()));
      await assertFails(getDoc(doc(anon(), path(ALICE, collection))));
      await assertFails(setDoc(doc(anon(), path(ALICE, collection)), build()));
    },
  );

  it('lets the owner delete their own documents but not anyone else’s', async () => {
    await seed(path(ALICE, 'accounts'), plain(account()));
    await assertFails(deleteDoc(doc(bob(), path(ALICE, 'accounts'))));
    await assertSucceeds(deleteDoc(doc(alice(), path(ALICE, 'accounts'))));
  });

  it('denies every path that is not under users/{uid}', async () => {
    await assertFails(setDoc(doc(alice(), 'other/doc1'), { a: 1 }));
    await assertFails(getDoc(doc(alice(), 'other/doc1')));
    await assertFails(setDoc(doc(alice(), `users/${ALICE}/unknown/doc1`), { a: 1 }));
  });
});

// ---------- users/{uid} validation ----------

describe('profile validation', () => {
  const create = (data: Record<string, unknown>) => setDoc(doc(alice(), `users/${ALICE}`), data);

  it.each([
    ['currency not 3 letters', { currency: 'US' }],
    ['currencyExponent 1', { currencyExponent: 1 }],
    ['budgetStartDay 0', { budgetStartDay: 0 }],
    ['budgetStartDay 29', { budgetStartDay: 29 }],
    ['budgetStartDay not an integer', { budgetStartDay: 1.5 }],
    ['unknown themePreference', { themePreference: 'blue' }],
    ['empty displayName', { displayName: '' }],
    ['displayName over 50 characters', { displayName: 'x'.repeat(51) }],
    ['onboardingComplete not a boolean', { onboardingComplete: 'yes' }],
    ['extra field', { isAdmin: true }],
    ['client-set createdAt', { createdAt: today() }],
  ])('rejects %s', async (_name, over) => {
    await assertFails(create(profile(over)));
  });

  it('rejects a missing field', async () => {
    const { displayName: _omit, ...rest } = profile();
    await assertFails(create(rest));
  });

  it('allows a valid update that keeps createdAt', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    const next = { ...plain(profile()), budgetStartDay: 15, themePreference: 'dark' };
    await assertSucceeds(setDoc(doc(alice(), `users/${ALICE}`), next));
  });

  it('rejects an update that changes createdAt', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    const next = { ...plain(profile()), createdAt: Timestamp.fromDate(new Date('2020-01-01')) };
    await assertFails(setDoc(doc(alice(), `users/${ALICE}`), next));
  });

  it('rejects a defaultCategoriesSeeded flag that is not a boolean', async () => {
    await assertFails(create(profile({ defaultCategoriesSeeded: 'yes' })));
  });

  it('lets the flag be set to true and never back to false', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    const ref = doc(alice(), `users/${ALICE}`);
    await assertSucceeds(setDoc(ref, { ...plain(profile()), defaultCategoriesSeeded: true }));
    await assertFails(setDoc(ref, { ...plain(profile()), defaultCategoriesSeeded: false }));
    await assertFails(setDoc(ref, plain(profile())));
  });
});

describe('default category seeding (FR-014)', () => {
  it('lets the owner create all default categories and set the flag in one batch', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    const firestore = alice();
    const batch = writeBatch(firestore);
    for (const c of DEFAULT_CATEGORIES) {
      batch.set(doc(firestore, path(ALICE, 'categories').replace('doc1', c.id)), {
        name: c.name,
        kind: c.kind,
        icon: c.icon,
        color: c.color,
        archived: false,
        isDefault: true,
      });
    }
    batch.update(doc(firestore, `users/${ALICE}`), { defaultCategoriesSeeded: true });
    await assertSucceeds(batch.commit());
    expect(DEFAULT_CATEGORIES).toHaveLength(19);
  });

  it('denies another user seeding someone else’s categories', async () => {
    await seed(`users/${ALICE}`, plain(profile()));
    const firestore = bob();
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, `users/${ALICE}`), { defaultCategoriesSeeded: true });
    await assertFails(batch.commit());
  });
});

// ---------- accounts and categories ----------

describe('accounts', () => {
  const create = (over: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'accounts')), account(over));

  it.each([
    ['unknown type', { type: 'crypto' }],
    ['empty name', { name: '' }],
    ['float balance', { balanceMinor: 10.5 }],
    ['string balance', { balanceMinor: '100' }],
    ['archived not a boolean', { archived: 'no' }],
    ['extra field', { extra: 1 }],
  ])('rejects %s', async (_name, over) => {
    await assertFails(create(over));
  });

  it('allows a negative balance (a card in debt)', async () => {
    await assertSucceeds(create({ balanceMinor: -5000, type: 'card' }));
  });

  it('rejects changing createdAt', async () => {
    await seed(path(ALICE, 'accounts'), plain(account()));
    const next = { ...plain(account()), createdAt: Timestamp.fromDate(new Date('2020-01-01')) };
    await assertFails(setDoc(doc(alice(), path(ALICE, 'accounts')), next));
  });
});

describe('categories', () => {
  const create = (over: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'categories')), category(over));

  it.each([
    ['unknown kind', { kind: 'transfer' }],
    ['missing icon', { icon: '' }],
    ['name over 40 characters', { name: 'x'.repeat(41) }],
    ['isDefault not a boolean', { isDefault: 1 }],
  ])('rejects %s', async (_name, over) => {
    await assertFails(create(over));
  });

  it('allows renaming and changing the icon and colour', async () => {
    await seed(path(ALICE, 'categories'), category());
    await assertSucceeds(
      setDoc(
        doc(alice(), path(ALICE, 'categories')),
        category({ name: 'Food', icon: 'pizza', color: 'orange' }),
      ),
    );
  });

  it('allows archiving', async () => {
    await seed(path(ALICE, 'categories'), category());
    await assertSucceeds(
      setDoc(doc(alice(), path(ALICE, 'categories')), category({ archived: true })),
    );
  });

  it('rejects changing the kind of an existing category', async () => {
    await seed(path(ALICE, 'categories'), category());
    await assertFails(
      setDoc(doc(alice(), path(ALICE, 'categories')), category({ kind: 'income' })),
    );
  });

  it('rejects changing isDefault on an existing category', async () => {
    await seed(path(ALICE, 'categories'), category());
    await assertFails(
      setDoc(doc(alice(), path(ALICE, 'categories')), category({ isDefault: false })),
    );
  });
});

// ---------- transactions ----------

describe('transactions', () => {
  const create = (data: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'transactions')), data);

  // Refunds, loans and repayments are only valid together with a second document; see the
  // refund and loan tests below.
  it.each(
    Object.keys(transactions).filter((t) => !['refund', 'loan', 'loanRepayment'].includes(t)),
  )('allows a valid %s', async (type) => {
    await assertSucceeds(create(transactions[type]));
  });

  it('rejects an invalid recurringRuleId', async () => {
    await assertFails(create({ ...transactions.income, recurringRuleId: '' }));
    await assertFails(create({ ...transactions.expense, recurringRuleId: 42 }));
  });

  it('rejects an unknown type', async () => {
    await assertFails(create({ ...txBase('gift'), categoryId: 'cat1' }));
  });

  it.each([
    ['zero', 0],
    ['negative', -5],
    ['a float', 1.5],
    ['a string', '25'],
  ])('rejects an amount that is %s', async (_name, amountMinor) => {
    await assertFails(create({ ...transactions.expense, amountMinor }));
  });

  it('rejects a missing required field', async () => {
    const { categoryId: _omit, ...rest } = transactions.income;
    await assertFails(create(rest));
  });

  it('rejects a field that belongs to another type', async () => {
    await assertFails(create({ ...transactions.income, toAccountId: 'acc2' }));
    await assertFails(create({ ...transactions.transfer, categoryId: 'cat1' }));
  });

  it('rejects a transfer to the same account', async () => {
    await assertFails(create({ ...transactions.transfer, toAccountId: 'acc1' }));
  });

  it('rejects an expense refunded for more than its amount', async () => {
    await assertFails(create({ ...transactions.expense, refundedMinor: 2501 }));
    await assertSucceeds(create({ ...transactions.expense, refundedMinor: 2500 }));
  });

  it('rejects an unknown adjustment direction', async () => {
    await assertFails(create({ ...transactions.adjustment, direction: 'sideways' }));
  });

  it('rejects a note over 200 characters', async () => {
    await assertFails(create({ ...transactions.income, note: 'x'.repeat(201) }));
  });

  it('rejects a date that is not a timestamp', async () => {
    await assertFails(create({ ...transactions.income, date: '2026-12-10' }));
  });

  it('rejects a client-set updatedAt or createdAt', async () => {
    await assertFails(create({ ...transactions.income, updatedAt: today() }));
    await assertFails(create({ ...transactions.income, createdAt: today() }));
  });

  it('allows an update that keeps type and createdAt', async () => {
    await seed(path(ALICE, 'transactions'), plain(transactions.income));
    const next = { ...plain(transactions.income), amountMinor: 9900, updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(alice(), path(ALICE, 'transactions')), next));
  });

  it('rejects an update that changes the type', async () => {
    await seed(path(ALICE, 'transactions'), plain(transactions.income));
    const next = { ...plain(transactions.expense), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(alice(), path(ALICE, 'transactions')), next));
  });

  it('rejects an update that changes createdAt', async () => {
    await seed(path(ALICE, 'transactions'), plain(transactions.income));
    const next = {
      ...plain(transactions.income),
      createdAt: Timestamp.fromDate(new Date('2020-01-01')),
      updatedAt: serverTimestamp(),
    };
    await assertFails(setDoc(doc(alice(), path(ALICE, 'transactions')), next));
  });
});

// ---------- budgets, goals, recurring, loans ----------

describe('budgets', () => {
  const budgetPath = (id: string) => `users/${ALICE}/budgets/${id}`;
  const seedCategory = (id = 'cat1', over: Record<string, unknown> = {}) =>
    seed(`users/${ALICE}/categories/${id}`, category(over));
  const create = (id: string, data: Record<string, unknown>) =>
    setDoc(doc(alice(), budgetPath(id)), data);

  it('allows a category budget whose id is the category id', async () => {
    await seedCategory();
    await assertSucceeds(create('cat1', budget()));
  });

  it('allows an overall budget with a null category and the id overall', async () => {
    await assertSucceeds(create('overall', budget({ categoryId: null })));
  });

  it('rejects an id that is not the category id, so one budget per category', async () => {
    await seedCategory();
    await assertFails(create('some-other-id', budget()));
    await assertFails(create('overall', budget()));
    await assertFails(create('cat1', budget({ categoryId: null })));
  });

  it('rejects a budget for an income category or a category that does not exist', async () => {
    await seedCategory('inc1', { kind: 'income' });
    await assertFails(create('inc1', budget({ categoryId: 'inc1' })));
    await assertFails(create('cat1', budget()));
  });

  it('allows lastAlert with a period key and a threshold of 80 or 100', async () => {
    await seedCategory();
    await assertSucceeds(
      create('cat1', budget({ lastAlert: { periodKey: '2026-12', threshold: 80 } })),
    );
    await assertSucceeds(
      create('cat1', budget({ lastAlert: { periodKey: '2026-12', threshold: 100 } })),
    );
    await assertSucceeds(create('cat1', budget({ lastAlert: null })));
  });

  it('allows recording an alert on an existing budget', async () => {
    await seedCategory();
    await seed(budgetPath('cat1'), budget());
    await assertSucceeds(
      updateDoc(doc(alice(), budgetPath('cat1')), {
        lastAlert: { periodKey: '2026-12', threshold: 80 },
      }),
    );
  });

  it.each([
    ['zero limit', { limitMinor: 0 }],
    ['float limit', { limitMinor: 10.5 }],
    ['malformed lastAlert', { lastAlert: { periodKey: '2026-12' } }],
    ['a threshold of 90', { lastAlert: { periodKey: '2026-12', threshold: 90 } }],
    ['extra field', { spentMinor: 100 }],
  ])('rejects %s', async (_name, over) => {
    await seedCategory();
    await assertFails(create('cat1', budget(over)));
  });

  it('lets only the owner read, change or delete a budget', async () => {
    await seedCategory();
    await seed(budgetPath('cat1'), budget());
    await assertFails(getDoc(doc(bob(), budgetPath('cat1'))));
    await assertFails(getDoc(doc(anon(), budgetPath('cat1'))));
    await assertFails(deleteDoc(doc(bob(), budgetPath('cat1'))));
    await assertSucceeds(getDoc(doc(alice(), budgetPath('cat1'))));
    await assertSucceeds(deleteDoc(doc(alice(), budgetPath('cat1'))));
  });
});

describe('goals', () => {
  const createGoal = (data: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'goals')), data);
  const goalPath = `users/${ALICE}/goals/g1`;
  const contributionPath = (id: string) => `${goalPath}/contributions/${id}`;
  const reachedAt = () => Timestamp.fromDate(new Date());

  /** A contribution written in the same batch as the goal's new saved amount (I-2). */
  async function contribute(
    data: Record<string, unknown>,
    goalUpdate: Record<string, unknown>,
    id = 'c1',
  ) {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, contributionPath(id)), data);
    batch.update(doc(db, goalPath), goalUpdate);
    return batch.commit();
  }

  it('allows optional dates', async () => {
    await assertSucceeds(createGoal(goal({ targetDate: today(), completedAt: null })));
  });

  it.each([
    ['zero target', { targetMinor: 0 }],
    ['negative saved amount', { savedMinor: -1 }],
    ['non-timestamp targetDate', { targetDate: 'soon' }],
    ['empty name', { name: '' }],
    ['a new goal that already has savings', { savedMinor: 100 }],
    ['completedAt while below the target', { completedAt: today() }],
  ])('rejects a goal with %s', async (_name, over) => {
    await assertFails(createGoal(goal(over)));
  });

  it('lets the owner edit the name, target and date without touching savings', async () => {
    await seed(goalPath, goal({ savedMinor: 5000 }));
    await assertSucceeds(updateDoc(doc(alice(), goalPath), { name: 'Phone', targetMinor: 90000 }));
  });

  it('requires completedAt exactly when the target is reached', async () => {
    await seed(goalPath, goal({ savedMinor: 5000 }));
    await assertFails(updateDoc(doc(alice(), goalPath), { targetMinor: 5000 }));
    await assertSucceeds(
      updateDoc(doc(alice(), goalPath), { targetMinor: 5000, completedAt: reachedAt() }),
    );
    await assertFails(updateDoc(doc(alice(), goalPath), { targetMinor: 9000 }));
    await assertSucceeds(
      updateDoc(doc(alice(), goalPath), { targetMinor: 9000, completedAt: null }),
    );
  });

  it('allows an add contribution that raises savedMinor by its amount', async () => {
    await seed(goalPath, goal());
    await assertSucceeds(contribute(contribution({ amountMinor: 1000 }), { savedMinor: 1000 }));
  });

  it('allows a withdraw contribution that lowers savedMinor by its amount', async () => {
    await seed(goalPath, goal({ savedMinor: 5000 }));
    await assertSucceeds(
      contribute(contribution({ amountMinor: 2000, direction: 'withdraw' }), { savedMinor: 3000 }),
    );
  });

  it('allows the contribution that reaches the target with completedAt', async () => {
    await seed(goalPath, goal({ targetMinor: 5000, savedMinor: 4000 }));
    await assertSucceeds(
      contribute(contribution({ amountMinor: 1000 }), {
        savedMinor: 5000,
        completedAt: reachedAt(),
      }),
    );
  });

  it('rejects a contribution without the matching goal change', async () => {
    await seed(goalPath, goal());
    await assertFails(setDoc(doc(alice(), contributionPath('c1')), contribution()));
  });

  it('rejects a contribution that disagrees with the goal total', async () => {
    await seed(goalPath, goal({ savedMinor: 5000 }));
    await assertFails(contribute(contribution({ amountMinor: 1000 }), { savedMinor: 5500 }));
    await assertFails(
      contribute(contribution({ amountMinor: 1000, direction: 'withdraw' }), { savedMinor: 6000 }),
    );
  });

  it('rejects a withdrawal larger than the saved amount', async () => {
    await seed(goalPath, goal({ savedMinor: 500 }));
    await assertFails(
      contribute(contribution({ amountMinor: 1000, direction: 'withdraw' }), { savedMinor: -500 }),
    );
  });

  it('rejects bad contributions', async () => {
    await seed(goalPath, goal({ savedMinor: 5000 }));
    await assertFails(contribute(contribution({ direction: 'borrow' }), { savedMinor: 6000 }));
    await assertFails(contribute(contribution({ amountMinor: 0 }), { savedMinor: 5000 }));
  });

  it('does not allow a contribution to be edited', async () => {
    await seed(goalPath, goal({ savedMinor: 1000 }));
    await seed(contributionPath('c1'), contribution({ amountMinor: 1000 }));
    await assertFails(updateDoc(doc(alice(), contributionPath('c1')), { amountMinor: 2000 }));
  });

  it('allows deleting a contribution that reverses the goal total', async () => {
    await seed(goalPath, goal({ savedMinor: 1000 }));
    await seed(contributionPath('c1'), contribution({ amountMinor: 1000 }));
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, contributionPath('c1')));
    batch.update(doc(db, goalPath), { savedMinor: 0 });
    await assertSucceeds(batch.commit());
  });

  it('rejects deleting a contribution without reversing it', async () => {
    await seed(goalPath, goal({ savedMinor: 1000 }));
    await seed(contributionPath('c1'), contribution({ amountMinor: 1000 }));
    await assertFails(deleteDoc(doc(alice(), contributionPath('c1'))));
  });

  it('allows deleting a goal together with its contributions', async () => {
    await seed(goalPath, goal({ savedMinor: 1000 }));
    await seed(contributionPath('c1'), contribution({ amountMinor: 1000 }));
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, goalPath));
    batch.delete(doc(db, contributionPath('c1')));
    await assertSucceeds(batch.commit());
  });

  it('denies another user access to goals and contributions', async () => {
    await seed(goalPath, goal());
    await assertFails(getDoc(doc(bob(), goalPath)));
    await assertFails(deleteDoc(doc(bob(), goalPath)));
  });
});

describe('recurring rules', () => {
  const create = (data: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'recurring')), data);
  const rulePath = `users/${ALICE}/recurring/r1`;
  const nextMonth = () => Timestamp.fromDate(new Date('2027-01-10T00:00:00Z'));
  const earlier = () => Timestamp.fromDate(new Date('2026-11-10T00:00:00Z'));

  it('allows an end date', async () => {
    await assertSucceeds(create(recurring({ endDate: today() })));
  });

  it('allows a rule with the reminder switched off', async () => {
    await assertSucceeds(create(recurring({ reminderDaysBefore: null })));
  });

  it.each([
    ['unknown frequency', { frequency: 'daily' }],
    ['transfer type', { type: 'transfer' }],
    ['negative reminder days', { reminderDaysBefore: -1 }],
    ['reminder days over 30', { reminderDaysBefore: 31 }],
    ['non-integer reminder days', { reminderDaysBefore: 1.5 }],
    ['zero amount', { amountMinor: 0 }],
  ])('rejects %s', async (_name, over) => {
    await assertFails(create(recurring(over)));
  });

  it('allows editing the amount, account, category, end date and reminder', async () => {
    await seed(rulePath, recurring());
    await assertSucceeds(
      updateDoc(doc(alice(), rulePath), {
        amountMinor: 12000,
        accountId: 'acc2',
        categoryId: 'cat2',
        endDate: nextMonth(),
        reminderDaysBefore: null,
      }),
    );
  });

  it('pauses a rule', async () => {
    await seed(rulePath, recurring());
    await assertSucceeds(updateDoc(doc(alice(), rulePath), { active: false }));
  });

  it.each([
    ['type', { type: 'income' }],
    ['frequency', { frequency: 'weekly' }],
    ['start date', { startDate: nextMonth() }],
  ])('locks the %s after creation', async (_name, over) => {
    await seed(rulePath, recurring());
    await assertFails(updateDoc(doc(alice(), rulePath), over));
  });

  it('moves the next due date forward but never back', async () => {
    await seed(rulePath, recurring());
    await assertSucceeds(updateDoc(doc(alice(), rulePath), { nextDueDate: nextMonth() }));
    await assertFails(updateDoc(doc(alice(), rulePath), { nextDueDate: earlier() }));
  });
});

describe('recurring occurrences (I-4)', () => {
  const rulePath = `users/${ALICE}/recurring/r1`;
  const txPath = (id: string) => `users/${ALICE}/transactions/${id}`;
  const nextMonth = () => Timestamp.fromDate(new Date('2027-01-10T00:00:00Z'));

  /** The generated transaction and the rule's new next due date, in one write. */
  async function generate(
    data: Record<string, unknown>,
    id: string,
    ruleUpdate: Record<string, unknown> | null,
  ) {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath(id)), data);
    if (ruleUpdate) batch.update(doc(db, rulePath), ruleUpdate);
    return batch.commit();
  }

  beforeEach(async () => {
    await seed(rulePath, recurring({ amountMinor: 2500 }));
  });

  it('allows an expense generated together with the rule advance', async () => {
    await assertSucceeds(
      generate({ ...transactions.expense, recurringRuleId: 'r1' }, 'r1_2026-12-10', {
        nextDueDate: nextMonth(),
      }),
    );
  });

  it('allows an income generated together with the rule advance', async () => {
    await seed(rulePath, recurring({ type: 'income', amountMinor: 2500 }));
    await assertSucceeds(
      generate({ ...transactions.income, recurringRuleId: 'r1' }, 'r1_2026-12-10', {
        nextDueDate: nextMonth(),
      }),
    );
  });

  it('rejects an occurrence without the rule advance', async () => {
    await assertFails(
      generate({ ...transactions.expense, recurringRuleId: 'r1' }, 'r1_2026-12-10', null),
    );
  });

  it('rejects an advance that does not pass the occurrence', async () => {
    await assertFails(
      generate({ ...transactions.expense, recurringRuleId: 'r1' }, 'r1_2026-12-10', {
        nextDueDate: today(),
      }),
    );
  });

  it('rejects an id that is not prefixed with the rule id', async () => {
    await assertFails(
      generate({ ...transactions.expense, recurringRuleId: 'r1' }, 'other_2026-12-10', {
        nextDueDate: nextMonth(),
      }),
    );
  });

  it('rejects an occurrence that disagrees with its rule', async () => {
    await assertFails(
      generate(
        { ...transactions.expense, amountMinor: 999, recurringRuleId: 'r1' },
        'r1_2026-12-10',
        { nextDueDate: nextMonth() },
      ),
    );
    await assertFails(
      generate({ ...transactions.income, recurringRuleId: 'r1' }, 'r1_2026-12-10', {
        nextDueDate: nextMonth(),
      }),
    );
  });

  it('rejects an occurrence for a rule that does not exist', async () => {
    await assertFails(
      setDoc(doc(alice(), txPath('nope_2026-12-10')), {
        ...transactions.expense,
        recurringRuleId: 'nope',
      }),
    );
  });
});

describe('loans', () => {
  const create = (data: Record<string, unknown>) =>
    setDoc(doc(alice(), path(ALICE, 'loans')), data);

  it('rejects a loan written without its principal transaction', async () => {
    await assertFails(create(loan()));
  });

  it.each([
    ['unknown kind', { kind: 'gifted' }],
    ['unknown status', { status: 'lost' }],
    ['repaid more than the principal', { repaidMinor: 20001 }],
    ['zero principal', { principalMinor: 0 }],
    ['empty counterparty', { counterparty: '' }],
  ])('rejects %s', async (_name, over) => {
    await assertFails(create(loan(over)));
  });
});

// ---------- Write shapes used by the transaction repository (I-1) ----------

describe('transaction writes with balance updates', () => {
  const txPath = (id: string) => `users/${ALICE}/transactions/${id}`;
  const accPath = (id: string) => `users/${ALICE}/accounts/${id}`;
  const seedAccounts = async () => {
    await seed(accPath('acc1'), plain(account()));
    await seed(accPath('acc2'), plain(account({ name: 'Bank', type: 'bank' })));
  };
  const balanceOf = async (id: string) =>
    (await getDoc(doc(env.authenticatedContext(ALICE).firestore(), accPath(id)))).data()
      ?.balanceMinor;

  it('creates an expense and lowers the balance in one batch', async () => {
    await seedAccounts();
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath('t1')), transactions.expense);
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(-2500) });
    await assertSucceeds(batch.commit());
    expect(await balanceOf('acc1')).toBe(7500);
  });

  it('creates a transfer and changes both balances in one batch', async () => {
    await seedAccounts();
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath('t1')), transactions.transfer);
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(-2500) });
    batch.update(doc(db, accPath('acc2')), { balanceMinor: increment(2500) });
    await assertSucceeds(batch.commit());
    expect(await balanceOf('acc1')).toBe(7500);
    expect(await balanceOf('acc2')).toBe(12500);
  });

  it('deletes a transaction and restores the balance in one batch', async () => {
    await seedAccounts();
    await seed(txPath('t1'), plain(transactions.expense));
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, txPath('t1')));
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(2500) });
    await assertSucceeds(batch.commit());
    expect(await balanceOf('acc1')).toBe(12500);
  });

  it('edits amount and account with a partial update (runTransaction shape)', async () => {
    await seedAccounts();
    await seed(txPath('t1'), plain(transactions.expense));
    const db = alice();
    const batch = writeBatch(db);
    batch.update(doc(db, txPath('t1')), {
      amountMinor: 4000,
      accountId: 'acc2',
      date: today(),
      note: 'edited',
      categoryId: 'cat1',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(2500) });
    batch.update(doc(db, accPath('acc2')), { balanceMinor: increment(-4000) });
    await assertSucceeds(batch.commit());
    expect(await balanceOf('acc1')).toBe(12500);
    expect(await balanceOf('acc2')).toBe(6000);
  });

  it('rejects an edit that does not refresh updatedAt', async () => {
    await seed(txPath('t1'), plain(transactions.expense));
    const db = alice();
    const batch = writeBatch(db);
    batch.update(doc(db, txPath('t1')), { amountMinor: 4000 });
    await assertFails(batch.commit());
  });

  it('rejects a batch whose transaction is invalid, so no balance changes', async () => {
    await seedAccounts();
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath('t1')), { ...transactions.expense, amountMinor: 0 });
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(0) });
    await assertFails(batch.commit());
    expect(await balanceOf('acc1')).toBe(10000);
  });

  it('denies another user writing a transaction into this account', async () => {
    await seedAccounts();
    await assertFails(setDoc(doc(bob(), txPath('t1')), transactions.expense));
  });
});

// ---------- Refunds and adjustments (I-6, FR-046 to FR-048) ----------

describe('refunds and adjustments', () => {
  const txPath = (id: string) => `users/${ALICE}/transactions/${id}`;
  const accPath = (id: string) => `users/${ALICE}/accounts/${id}`;
  const seedExpense = async (over: Record<string, unknown> = {}) => {
    await seed(accPath('acc1'), plain(account()));
    await seed(txPath('exp1'), plain({ ...transactions.expense, ...over }));
  };
  const refundDoc = (over: Record<string, unknown> = {}) => ({
    ...transactions.refund,
    refundOfId: 'exp1',
    ...over,
  });
  /** The write the repository makes: refund, expense total and balance in one batch. */
  const refundBatch = (id: string, refund: Record<string, unknown>, refundedAfter: number) => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath(id)), refund);
    batch.update(doc(db, txPath('exp1')), {
      refundedMinor: refundedAfter,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, accPath('acc1')), {
      balanceMinor: increment(refund.amountMinor as number),
    });
    return batch.commit();
  };

  it('allows a refund within the cap that raises the expense total by its amount', async () => {
    await seedExpense();
    await assertSucceeds(refundBatch('r1', refundDoc({ amountMinor: 1000 }), 1000));
  });

  it('allows refunds up to the full amount, then rejects the one that exceeds it', async () => {
    await seedExpense();
    await assertSucceeds(refundBatch('r1', refundDoc({ amountMinor: 1500 }), 1500));
    // 1500 + 1500 = 3000 > 2500: the expense total would exceed its amount.
    await assertFails(refundBatch('r2', refundDoc({ amountMinor: 1500 }), 3000));
    await assertSucceeds(refundBatch('r3', refundDoc({ amountMinor: 1000 }), 2500));
  });

  it('rejects a refund that does not update the expense total', async () => {
    await seedExpense();
    await assertFails(setDoc(doc(alice(), txPath('r1')), refundDoc({ amountMinor: 1000 })));
  });

  it('rejects a refund whose expense total changes by a different amount', async () => {
    await seedExpense();
    await assertFails(refundBatch('r1', refundDoc({ amountMinor: 1000 }), 500));
  });

  it('rejects a refund with a different category from its expense', async () => {
    await seedExpense();
    await assertFails(
      refundBatch('r1', refundDoc({ amountMinor: 1000, categoryId: 'other' }), 1000),
    );
  });

  it('rejects a refund of something that is not an expense', async () => {
    await seed(accPath('acc1'), plain(account()));
    await seed(txPath('exp1'), plain(transactions.income));
    await assertFails(setDoc(doc(alice(), txPath('r1')), refundDoc()));
  });

  it('rejects a refund of an expense that does not exist', async () => {
    await assertFails(setDoc(doc(alice(), txPath('r1')), refundDoc()));
  });

  it('rejects deleting an expense that has refunds, allows it after the refund is deleted', async () => {
    await seedExpense({ refundedMinor: 1000 });
    await seed(txPath('r1'), plain(refundDoc({ amountMinor: 1000 })));
    await assertFails(deleteDoc(doc(alice(), txPath('exp1'))));

    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, txPath('r1')));
    batch.update(doc(db, txPath('exp1')), { refundedMinor: 0, updatedAt: serverTimestamp() });
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(-1000) });
    await assertSucceeds(batch.commit());
    await assertSucceeds(deleteDoc(doc(alice(), txPath('exp1'))));
  });

  it('rejects deleting a refund without lowering the expense total', async () => {
    await seedExpense({ refundedMinor: 1000 });
    await seed(txPath('r1'), plain(refundDoc({ amountMinor: 1000 })));
    await assertFails(deleteDoc(doc(alice(), txPath('r1'))));
  });

  it('allows editing a refund amount with the matching expense total change', async () => {
    await seedExpense({ refundedMinor: 1000 });
    await seed(txPath('r1'), plain(refundDoc({ amountMinor: 1000 })));
    const db = alice();
    const ok = writeBatch(db);
    ok.update(doc(db, txPath('r1')), { amountMinor: 2000, updatedAt: serverTimestamp() });
    ok.update(doc(db, txPath('exp1')), { refundedMinor: 2000, updatedAt: serverTimestamp() });
    await assertSucceeds(ok.commit());

    const over = writeBatch(db);
    over.update(doc(db, txPath('r1')), { amountMinor: 2600, updatedAt: serverTimestamp() });
    over.update(doc(db, txPath('exp1')), { refundedMinor: 2600, updatedAt: serverTimestamp() });
    await assertFails(over.commit());
  });

  it('rejects editing a refund to point at another expense or category', async () => {
    await seedExpense({ refundedMinor: 1000 });
    await seed(txPath('r1'), plain(refundDoc({ amountMinor: 1000 })));
    await assertFails(
      setDoc(doc(alice(), txPath('r1')), {
        ...plain(refundDoc({ amountMinor: 1000 })),
        refundOfId: 'exp2',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('lets an adjustment raise or lower a balance in one batch', async () => {
    await seed(accPath('acc1'), plain(account()));
    for (const [direction, delta] of [
      ['increase', 700],
      ['decrease', -700],
    ] as const) {
      const db = alice();
      const batch = writeBatch(db);
      batch.set(doc(db, txPath(`adj-${direction}`)), {
        ...transactions.adjustment,
        amountMinor: 700,
        direction,
      });
      batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(delta) });
      await assertSucceeds(batch.commit());
    }
  });

  it('allows a refund that edits nothing but its own note', async () => {
    await seedExpense({ refundedMinor: 1000 });
    await seed(txPath('r1'), plain(refundDoc({ amountMinor: 1000 })));
    const db = alice();
    const batch = writeBatch(db);
    batch.update(doc(db, txPath('r1')), { note: 'late', updatedAt: serverTimestamp() });
    batch.update(doc(db, txPath('exp1')), { updatedAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
  });
});

// ---------- Loans and repayments (I-7, FR-110 to FR-113) ----------

describe('loans and repayments', () => {
  const txPath = (id: string) => `users/${ALICE}/transactions/${id}`;
  const accPath = (id: string) => `users/${ALICE}/accounts/${id}`;
  const loanPath = (id: string) => `users/${ALICE}/loans/${id}`;
  const principal = (over: Record<string, unknown> = {}) => ({
    ...txBase('loan'),
    amountMinor: 20000,
    loanId: 'loan1',
    ...over,
  });
  const repayment = (amountMinor: number, over: Record<string, unknown> = {}) => ({
    ...txBase('loanRepayment'),
    amountMinor,
    loanId: 'loan1',
    ...over,
  });
  const seedBase = async (repaidMinor = 0) => {
    await seed(accPath('acc1'), plain(account()));
    await seed(
      loanPath('loan1'),
      plain(
        loan({
          repaidMinor,
          status: repaidMinor === 20000 ? 'settled' : 'open',
        }),
      ),
    );
    await seed(txPath('loan1_principal'), plain(principal()));
    if (repaidMinor > 0) await seed(txPath('rep1'), plain(repayment(repaidMinor)));
  };

  /** What the repository writes to record a loan. */
  const createLoanBatch = (
    loanOver: Record<string, unknown> = {},
    principalOver: Record<string, unknown> = {},
    principalId = 'loan1_principal',
  ) => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, loanPath('loan1')), loan(loanOver));
    batch.set(doc(db, txPath(principalId)), principal(principalOver));
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(-20000) });
    return batch.commit();
  };

  /** What the repository writes to record a repayment. */
  const repayBatch = (amountMinor: number, repaidAfter: number, id = 'rep-new') => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, txPath(id)), repayment(amountMinor));
    batch.update(doc(db, loanPath('loan1')), {
      repaidMinor: repaidAfter,
      status: repaidAfter === 20000 ? 'settled' : 'open',
    });
    batch.update(doc(db, accPath('acc1')), { balanceMinor: increment(amountMinor) });
    return batch.commit();
  };

  it('allows a lent loan and a borrowed loan with their principal', async () => {
    await seed(accPath('acc1'), plain(account()));
    await assertSucceeds(createLoanBatch());
    await env.clearFirestore();
    await seed(accPath('acc1'), plain(account()));
    await assertSucceeds(createLoanBatch({ kind: 'borrowed', dueDate: today() }));
  });

  it('rejects a loan whose principal transaction is missing or mismatched', async () => {
    await seed(accPath('acc1'), plain(account()));
    await assertFails(createLoanBatch({}, { amountMinor: 19999 }));
    await assertFails(createLoanBatch({}, { accountId: 'acc2' }));
    await assertFails(createLoanBatch({}, {}, 'wrong-id'));
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, loanPath('loan1')), loan());
    await assertFails(batch.commit());
  });

  it('rejects a new loan that already shows repayments', async () => {
    await seed(accPath('acc1'), plain(account()));
    await assertFails(createLoanBatch({ repaidMinor: 5000 }));
  });

  it('rejects a status that disagrees with the repaid amount', async () => {
    await seed(accPath('acc1'), plain(account()));
    await assertFails(createLoanBatch({ status: 'settled' }));
  });

  it('allows repaying in steps until exactly settled, then rejects any more', async () => {
    await seedBase();
    await assertSucceeds(repayBatch(5000, 5000));
    await seed(loanPath('loan1'), plain(loan({ repaidMinor: 5000 })));
    await assertSucceeds(repayBatch(15000, 20000, 'rep-final'));
  });

  it('rejects a repayment above the outstanding amount', async () => {
    await seedBase(15000);
    await assertFails(repayBatch(5001, 20001));
    await assertFails(repayBatch(5001, 20000));
  });

  it('rejects a repayment that does not change the loan total by its amount', async () => {
    await seedBase();
    await assertFails(repayBatch(5000, 4000));
    await assertFails(setDoc(doc(alice(), txPath('rep-new')), repayment(5000)));
  });

  it('rejects a repayment against a loan that does not exist', async () => {
    await seed(accPath('acc1'), plain(account()));
    await assertFails(setDoc(doc(alice(), txPath('rep-new')), repayment(5000)));
  });

  it('lets a repayment be edited and deleted with the matching loan change', async () => {
    await seedBase(5000);
    const db = alice();
    const edit = writeBatch(db);
    edit.update(doc(db, txPath('rep1')), { amountMinor: 8000, updatedAt: serverTimestamp() });
    edit.update(doc(db, loanPath('loan1')), { repaidMinor: 8000, status: 'open' });
    await assertSucceeds(edit.commit());

    const over = writeBatch(db);
    over.update(doc(db, txPath('rep1')), { amountMinor: 20001, updatedAt: serverTimestamp() });
    over.update(doc(db, loanPath('loan1')), { repaidMinor: 20001, status: 'settled' });
    await assertFails(over.commit());

    await assertFails(deleteDoc(doc(alice(), txPath('rep1'))));
    const del = writeBatch(db);
    del.delete(doc(db, txPath('rep1')));
    del.update(doc(db, loanPath('loan1')), { repaidMinor: 0, status: 'open' });
    await assertSucceeds(del.commit());
  });

  it('rejects editing or deleting a loan that has repayments', async () => {
    await seedBase(5000);
    const db = alice();
    const edit = writeBatch(db);
    edit.update(doc(db, loanPath('loan1')), { principalMinor: 30000 });
    edit.update(doc(db, txPath('loan1_principal')), {
      amountMinor: 30000,
      updatedAt: serverTimestamp(),
    });
    await assertFails(edit.commit());

    const del = writeBatch(db);
    del.delete(doc(db, loanPath('loan1')));
    del.delete(doc(db, txPath('loan1_principal')));
    await assertFails(del.commit());
  });

  it('allows editing a loan without repayments together with its principal', async () => {
    await seedBase();
    const db = alice();
    const edit = writeBatch(db);
    edit.update(doc(db, loanPath('loan1')), { principalMinor: 30000, counterparty: 'Alex' });
    edit.update(doc(db, txPath('loan1_principal')), {
      amountMinor: 30000,
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(edit.commit());
  });

  it('rejects changing a loan principal without its transaction, or changing the kind', async () => {
    await seedBase();
    await assertFails(updateOnly(loanPath('loan1'), { principalMinor: 30000 }));
    await assertFails(updateOnly(loanPath('loan1'), { kind: 'borrowed' }));
  });

  it('allows deleting a loan without repayments together with its principal', async () => {
    await seedBase();
    await assertFails(deleteDoc(doc(alice(), loanPath('loan1'))));
    await assertFails(deleteDoc(doc(alice(), txPath('loan1_principal'))));
    const db = alice();
    const del = writeBatch(db);
    del.delete(doc(db, loanPath('loan1')));
    del.delete(doc(db, txPath('loan1_principal')));
    await assertSucceeds(del.commit());
  });

  it('denies another user access to loans', async () => {
    await seedBase();
    await assertFails(getDoc(doc(bob(), loanPath('loan1'))));
    await assertFails(getDoc(doc(anon(), loanPath('loan1'))));
  });

  function updateOnly(docPath: string, data: Record<string, unknown>) {
    const db = alice();
    const batch = writeBatch(db);
    batch.update(doc(db, docPath), data);
    return batch.commit();
  }
});

// ---------- Account deletion (FR-005) ----------

describe('account deletion order', () => {
  const at = (...segments: string[]) => `users/${ALICE}/${segments.join('/')}`;

  /** A user with refunds, a loan with repayments, a goal with contributions and plain data. */
  async function seedEverything(): Promise<DeletionSnapshot> {
    await seed(`users/${ALICE}`, plain(profile()));
    await seed(at('accounts', 'acc1'), plain(account()));
    await seed(at('categories', 'cat1'), category());
    await seed(at('budgets', 'cat1'), budget());
    await seed(at('budgets', 'overall'), budget({ categoryId: null }));
    await seed(at('recurring', 'rule1'), plain(recurring()));
    await seed(at('transactions', 'inc1'), plain(transactions.income));
    await seed(at('transactions', 'exp1'), plain({ ...transactions.expense, refundedMinor: 1500 }));
    for (const [id, amount] of [
      ['ref1', 1000],
      ['ref2', 500],
    ] as const) {
      await seed(
        at('transactions', id),
        plain({ ...transactions.refund, refundOfId: 'exp1', amountMinor: amount }),
      );
    }
    await seed(at('loans', 'loan1'), plain(loan({ repaidMinor: 15000 })));
    await seed(
      at('transactions', 'loan1_principal'),
      plain({ ...transactions.loan, amountMinor: 20000, loanId: 'loan1' }),
    );
    for (const [id, amount] of [
      ['rep1', 10000],
      ['rep2', 5000],
    ] as const) {
      await seed(
        at('transactions', id),
        plain({ ...transactions.loanRepayment, loanId: 'loan1', amountMinor: amount }),
      );
    }
    await seed(at('goals', 'goal1'), plain(goal({ savedMinor: 2000 })));
    await seed(at('goals', 'goal1', 'contributions', 'con1'), plain(contribution()));
    await seed(at('goals', 'goal1', 'contributions', 'con2'), plain(contribution()));
    const tx = (id: string, type: string, amountMinor: number, extra = {}) => ({
      id,
      type,
      amountMinor,
      refundOfId: null,
      refundedMinor: 0,
      loanId: null,
      ...extra,
    });
    return {
      transactions: [
        tx('inc1', 'income', 2500),
        tx('exp1', 'expense', 2500, { refundedMinor: 1500 }),
        tx('ref1', 'refund', 1000, { refundOfId: 'exp1' }),
        tx('ref2', 'refund', 500, { refundOfId: 'exp1' }),
        tx('loan1_principal', 'loan', 20000, { loanId: 'loan1' }),
        tx('rep1', 'loanRepayment', 10000, { loanId: 'loan1' }),
        tx('rep2', 'loanRepayment', 5000, { loanId: 'loan1' }),
      ],
      loans: [{ id: 'loan1', principalMinor: 20000, repaidMinor: 15000 }],
      goals: [{ id: 'goal1', contributionIds: ['con1', 'con2'] }],
      accountIds: ['acc1'],
      categoryIds: ['cat1'],
      budgetIds: ['cat1', 'overall'],
      recurringIds: ['rule1'],
    };
  }

  it('lets the whole plan run under the rules and leaves nothing behind', async () => {
    const snapshot = await seedEverything();
    const db = alice();
    for (const step of planDeletion(snapshot)) {
      const batch = writeBatch(db);
      for (const op of step) {
        const ref = op.path.length === 0 ? doc(db, `users/${ALICE}`) : doc(db, at(...op.path));
        if (op.kind === 'delete') batch.delete(ref);
        else batch.update(ref, op.stamp ? { ...op.data, updatedAt: serverTimestamp() } : op.data);
      }
      await assertSucceeds(batch.commit());
    }
    await env.withSecurityRulesDisabled(async (context) => {
      const check = context.firestore();
      for (const p of [
        `users/${ALICE}`,
        at('accounts', 'acc1'),
        at('categories', 'cat1'),
        at('budgets', 'overall'),
        at('recurring', 'rule1'),
        at('transactions', 'exp1'),
        at('transactions', 'ref1'),
        at('transactions', 'rep2'),
        at('transactions', 'loan1_principal'),
        at('loans', 'loan1'),
        at('goals', 'goal1'),
        at('goals', 'goal1', 'contributions', 'con2'),
      ]) {
        expect((await getDoc(doc(check, p))).exists()).toBe(false);
      }
    });
  });

  it('would refuse the same deletes in the wrong order', async () => {
    await seedEverything();
    const db = alice();
    await assertFails(deleteDoc(doc(db, at('transactions', 'exp1')))); // it still has refunds
    await assertFails(deleteDoc(doc(db, at('loans', 'loan1')))); // it still has repayments
    await assertFails(deleteDoc(doc(db, at('goals', 'goal1', 'contributions', 'con1'))));
  });
});
