import * as dataAuth from '@/data/auth';

import { requestPasswordReset, signIn, signOut, signUp } from '../actions';

jest.mock('@/data/auth', () => ({
  signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(),
  sendResetEmail: jest.fn(),
  signOutUser: jest.fn(),
}));

const mocked = jest.mocked(dataAuth);

beforeEach(() => jest.resetAllMocks());

describe('signIn', () => {
  it('returns field errors and does not call Firebase for invalid input', async () => {
    const result = await signIn({ email: 'bad', password: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.email).toBeDefined();
    expect(mocked.signInWithEmail).not.toHaveBeenCalled();
  });

  it('signs in with the trimmed email', async () => {
    mocked.signInWithEmail.mockResolvedValue({ uid: 'u1', email: 'a@b.co', displayName: null });
    await expect(signIn({ email: ' a@b.co ', password: 'pw' })).resolves.toEqual({ ok: true });
    expect(mocked.signInWithEmail).toHaveBeenCalledWith('a@b.co', 'pw');
  });

  it('maps a Firebase error to a friendly message', async () => {
    mocked.signInWithEmail.mockRejectedValue({ code: 'auth/invalid-credential' });
    const result = await signIn({ email: 'a@b.co', password: 'pw' });
    expect(result).toEqual({ ok: false, error: 'Incorrect email or password.' });
  });
});

describe('signUp', () => {
  it('rejects a short password before calling Firebase', async () => {
    const result = await signUp({ displayName: 'Sam', email: 'a@b.co', password: '123' });
    expect(result.ok).toBe(false);
    expect(mocked.signUpWithEmail).not.toHaveBeenCalled();
  });

  it('creates the account with a trimmed name', async () => {
    mocked.signUpWithEmail.mockResolvedValue({ uid: 'u1', email: 'a@b.co', displayName: 'Sam' });
    const result = await signUp({ displayName: ' Sam ', email: 'a@b.co', password: 'secret1' });
    expect(result).toEqual({ ok: true });
    expect(mocked.signUpWithEmail).toHaveBeenCalledWith('Sam', 'a@b.co', 'secret1');
  });

  it('reports an existing account', async () => {
    mocked.signUpWithEmail.mockRejectedValue({ code: 'auth/email-already-in-use' });
    const result = await signUp({ displayName: 'Sam', email: 'a@b.co', password: 'secret1' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('already exists');
  });
});

describe('requestPasswordReset', () => {
  it('sends the email', async () => {
    mocked.sendResetEmail.mockResolvedValue();
    await expect(requestPasswordReset({ email: 'a@b.co' })).resolves.toEqual({ ok: true });
    expect(mocked.sendResetEmail).toHaveBeenCalledWith('a@b.co');
  });

  it('succeeds for an unknown account so emails cannot be probed', async () => {
    mocked.sendResetEmail.mockRejectedValue({ code: 'auth/user-not-found' });
    await expect(requestPasswordReset({ email: 'x@y.co' })).resolves.toEqual({ ok: true });
  });

  it('still reports network problems', async () => {
    mocked.sendResetEmail.mockRejectedValue({ code: 'auth/network-request-failed' });
    const result = await requestPasswordReset({ email: 'a@b.co' });
    expect(result.ok).toBe(false);
  });

  it('rejects an invalid email without calling Firebase', async () => {
    const result = await requestPasswordReset({ email: 'nope' });
    expect(result.ok).toBe(false);
    expect(mocked.sendResetEmail).not.toHaveBeenCalled();
  });
});

describe('signOut', () => {
  it('signs out', async () => {
    mocked.signOutUser.mockResolvedValue();
    await expect(signOut()).resolves.toEqual({ ok: true });
  });

  it('reports a failure', async () => {
    mocked.signOutUser.mockRejectedValue(new Error('boom'));
    const result = await signOut();
    expect(result.ok).toBe(false);
  });
});
