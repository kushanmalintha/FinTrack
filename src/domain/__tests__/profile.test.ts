import { buildProfile, fallbackDisplayName, validateDisplayName } from '../profile';

describe('buildProfile', () => {
  it('stores the chosen budget start day', () => {
    expect(buildProfile('A', 'USD', 25).budgetStartDay).toBe(25);
  });

  it('builds the onboarding profile with defaults', () => {
    expect(buildProfile('Kushan', 'LKR')).toEqual({
      displayName: 'Kushan',
      currency: 'LKR',
      currencyExponent: 2,
      budgetStartDay: 1,
      themePreference: 'system',
      onboardingComplete: true,
    });
  });

  it('uses the currency exponent for 0 and 3 decimal currencies', () => {
    expect(buildProfile('A', 'JPY').currencyExponent).toBe(0);
    expect(buildProfile('A', 'KWD').currencyExponent).toBe(3);
  });

  it('trims and limits the display name', () => {
    expect(buildProfile('  Sam  ', 'USD').displayName).toBe('Sam');
    expect(buildProfile('x'.repeat(80), 'USD').displayName).toHaveLength(50);
  });

  it('falls back to a default name when the name is blank', () => {
    expect(buildProfile('   ', 'USD').displayName).toBe('FinTrack user');
  });

  it('throws for an unsupported currency', () => {
    expect(() => buildProfile('A', 'XXX')).toThrow('Unsupported currency');
  });
});

describe('fallbackDisplayName', () => {
  it('prefers the account display name', () => {
    expect(fallbackDisplayName(' Kushan ', 'k@example.com')).toBe('Kushan');
  });

  it('uses the part of the email before the @', () => {
    expect(fallbackDisplayName(null, 'kushan@example.com')).toBe('kushan');
    expect(fallbackDisplayName('  ', 'sam@example.com')).toBe('sam');
  });

  it('uses a default when nothing is available', () => {
    expect(fallbackDisplayName(null, null)).toBe('FinTrack user');
  });
});

describe('validateDisplayName', () => {
  it('trims the name', () => {
    expect(validateDisplayName('  Kushan ')).toEqual({ ok: true, name: 'Kushan' });
  });

  it('refuses an empty name', () => {
    expect(validateDisplayName('   ')).toEqual({ ok: false, error: 'Enter a name' });
  });

  it('allows 50 characters and refuses 51, as the rules do', () => {
    expect(validateDisplayName('a'.repeat(50)).ok).toBe(true);
    expect(validateDisplayName('a'.repeat(51)).ok).toBe(false);
  });
});
