import { resetPasswordSchema, signInSchema, signUpSchema, validate } from '../auth-schemas';

describe('signInSchema', () => {
  it('accepts an email and a password and trims the email', () => {
    const result = validate(signInSchema, { email: '  a@b.co ', password: 'x' });
    expect(result).toEqual({ ok: true, data: { email: 'a@b.co', password: 'x' } });
  });

  it('reports each missing field', () => {
    const result = validate(signInSchema, { email: '', password: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.email).toBe('Enter your email address');
      expect(result.errors.password).toBe('Enter your password');
    }
  });

  it('rejects a malformed email', () => {
    const result = validate(signInSchema, { email: 'not-an-email', password: 'x' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.email).toBe('Enter a valid email address');
  });
});

describe('signUpSchema', () => {
  const valid = { displayName: ' Kushan ', email: 'k@example.com', password: 'secret1' };

  it('accepts valid input and trims the name', () => {
    const result = validate(signUpSchema, valid);
    expect(result).toEqual({
      ok: true,
      data: { displayName: 'Kushan', email: 'k@example.com', password: 'secret1' },
    });
  });

  it('rejects a short password', () => {
    const result = validate(signUpSchema, { ...valid, password: '12345' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.password).toBe('Use at least 6 characters');
  });

  it('rejects a blank or over-long name', () => {
    const blank = validate(signUpSchema, { ...valid, displayName: '   ' });
    expect(blank.ok).toBe(false);
    const long = validate(signUpSchema, { ...valid, displayName: 'x'.repeat(51) });
    expect(long.ok).toBe(false);
  });

  it('keeps only the first error per field', () => {
    const result = validate(signUpSchema, { displayName: '', email: '', password: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['displayName', 'email', 'password']);
    }
  });

  it('rejects non-string input', () => {
    expect(validate(signUpSchema, null).ok).toBe(false);
    expect(validate(signUpSchema, { displayName: 1, email: 2, password: 3 }).ok).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('requires a valid email', () => {
    expect(validate(resetPasswordSchema, { email: 'a@b.co' }).ok).toBe(true);
    expect(validate(resetPasswordSchema, { email: 'nope' }).ok).toBe(false);
  });
});
