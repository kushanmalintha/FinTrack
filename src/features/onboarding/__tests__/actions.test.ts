import * as dataAuth from '@/data/auth';
import * as users from '@/data/users';
import { OfflineError } from '@/lib/write-guard';

import { completeOnboarding } from '../actions';

jest.mock('@/data/users', () => ({ createProfile: jest.fn() }));
jest.mock('@/data/auth', () => ({ currentAuthUser: jest.fn() }));

const mocked = jest.mocked(users);
const mockedAuth = jest.mocked(dataAuth);
const user = { uid: 'u1', email: 'kushan@example.com', displayName: 'Kushan' };

beforeEach(() => jest.resetAllMocks());

describe('completeOnboarding', () => {
  it('requires a currency', async () => {
    const result = await completeOnboarding(user, null);
    expect(result).toEqual({ ok: false, error: 'Choose a currency to continue.' });
    expect(mocked.createProfile).not.toHaveBeenCalled();
  });

  it('rejects an unsupported currency', async () => {
    const result = await completeOnboarding(user, 'XXX');
    expect(result.ok).toBe(false);
    expect(mocked.createProfile).not.toHaveBeenCalled();
  });

  it('creates the profile with the chosen currency', async () => {
    mocked.createProfile.mockResolvedValue();
    await expect(completeOnboarding(user, 'LKR')).resolves.toEqual({ ok: true });
    expect(mocked.createProfile).toHaveBeenCalledWith('u1', {
      displayName: 'Kushan',
      currency: 'LKR',
      currencyExponent: 2,
      budgetStartDay: 1,
      themePreference: 'system',
      onboardingComplete: true,
    });
  });

  it('uses the email name when the account has no display name', async () => {
    mocked.createProfile.mockResolvedValue();
    await completeOnboarding({ ...user, displayName: null }, 'USD');
    expect(mocked.createProfile).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ displayName: 'kushan' }),
    );
  });

  it('prefers the freshest auth user, which has the name saved at sign-up', async () => {
    mocked.createProfile.mockResolvedValue();
    mockedAuth.currentAuthUser.mockReturnValue({
      uid: 'u1',
      email: 'kushan@example.com',
      displayName: 'Kushan M',
    });
    await completeOnboarding({ ...user, displayName: null }, 'USD');
    expect(mocked.createProfile).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ displayName: 'Kushan M' }),
    );
  });

  it('shows the offline message when the write is blocked', async () => {
    mocked.createProfile.mockRejectedValue(new OfflineError());
    const result = await completeOnboarding(user, 'LKR');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('offline');
  });
});
