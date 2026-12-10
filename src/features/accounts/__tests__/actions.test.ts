import * as data from '@/data/accounts';

import {
  accountRemovalOptions,
  addAccount,
  archiveAccount,
  removeAccount,
  saveAccount,
} from '../actions';

jest.mock('@/data/accounts', () => ({
  createAccount: jest.fn(),
  updateAccount: jest.fn(),
  setAccountArchived: jest.fn(),
  deleteAccount: jest.fn(),
  isAccountInUse: jest.fn(),
}));

const mocked = jest.mocked(data);
const input = { name: ' Wallet ', type: 'cash' as const, openingBalance: '1,250.50' };

beforeEach(() => jest.resetAllMocks());

describe('addAccount', () => {
  it('creates the account with the opening balance in minor units', async () => {
    mocked.createAccount.mockResolvedValue();
    await expect(addAccount('u1', 'LKR', input)).resolves.toEqual({ ok: true });
    expect(mocked.createAccount).toHaveBeenCalledWith('u1', {
      name: 'Wallet',
      type: 'cash',
      openingBalanceMinor: 125050,
    });
  });

  it('returns field errors and writes nothing for invalid input', async () => {
    const result = await addAccount('u1', 'LKR', { ...input, name: ' ', openingBalance: 'x' });
    expect(result.ok).toBe(false);
    expect(mocked.createAccount).not.toHaveBeenCalled();
  });

  it('shows the offline message when the write is blocked', async () => {
    const { OfflineError } = jest.requireActual('@/lib/write-guard');
    mocked.createAccount.mockRejectedValue(new OfflineError());
    const result = await addAccount('u1', 'LKR', input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('offline');
  });
});

describe('saveAccount', () => {
  it('updates the account', async () => {
    mocked.updateAccount.mockResolvedValue();
    await expect(saveAccount('u1', 'a1', 'LKR', input)).resolves.toEqual({ ok: true });
    expect(mocked.updateAccount).toHaveBeenCalledWith('u1', 'a1', expect.any(Object));
  });
});

describe('archiveAccount', () => {
  it('archives and unarchives', async () => {
    mocked.setAccountArchived.mockResolvedValue();
    await archiveAccount('u1', 'a1', true);
    await archiveAccount('u1', 'a1', false);
    expect(mocked.setAccountArchived).toHaveBeenNthCalledWith(1, 'u1', 'a1', true);
    expect(mocked.setAccountArchived).toHaveBeenNthCalledWith(2, 'u1', 'a1', false);
  });
});

describe('removeAccount (FR-021)', () => {
  it('deletes an account that nothing uses', async () => {
    mocked.isAccountInUse.mockResolvedValue(false);
    mocked.deleteAccount.mockResolvedValue();
    await expect(removeAccount('u1', 'a1')).resolves.toEqual({ ok: true });
    expect(mocked.deleteAccount).toHaveBeenCalledWith('u1', 'a1');
  });

  it('refuses to delete an account that has transactions', async () => {
    mocked.isAccountInUse.mockResolvedValue(true);
    const result = await removeAccount('u1', 'a1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('Archive it instead');
    expect(mocked.deleteAccount).not.toHaveBeenCalled();
  });

  it('does not delete when the in-use check fails', async () => {
    mocked.isAccountInUse.mockRejectedValue(new Error('unavailable'));
    const result = await removeAccount('u1', 'a1');
    expect(result.ok).toBe(false);
    expect(mocked.deleteAccount).not.toHaveBeenCalled();
  });
});

describe('accountRemovalOptions', () => {
  it('offers delete only for an unused account', async () => {
    mocked.isAccountInUse.mockResolvedValue(false);
    expect(await accountRemovalOptions('u1', 'a1')).toEqual({ canDelete: true, canArchive: true });
    mocked.isAccountInUse.mockResolvedValue(true);
    expect(await accountRemovalOptions('u1', 'a1')).toEqual({ canDelete: false, canArchive: true });
  });

  it('treats a failed check as in use', async () => {
    mocked.isAccountInUse.mockRejectedValue(new Error('offline'));
    expect(await accountRemovalOptions('u1', 'a1')).toEqual({ canDelete: false, canArchive: true });
  });
});
