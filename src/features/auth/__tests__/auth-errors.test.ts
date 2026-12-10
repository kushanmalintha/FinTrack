import { OfflineError, WriteTimeoutError } from '@/lib/write-guard';

import { authErrorMessage, errorCode, GENERIC_ERROR } from '../auth-errors';

describe('errorCode', () => {
  it('reads a string code from an error-like object', () => {
    expect(errorCode({ code: 'auth/invalid-credential' })).toBe('auth/invalid-credential');
  });

  it('returns undefined for anything else', () => {
    expect(errorCode(new Error('x'))).toBeUndefined();
    expect(errorCode(null)).toBeUndefined();
    expect(errorCode('auth/x')).toBeUndefined();
    expect(errorCode({ code: 42 })).toBeUndefined();
  });
});

describe('authErrorMessage', () => {
  it('uses one message for wrong password and unknown account', () => {
    const wrong = authErrorMessage({ code: 'auth/wrong-password' });
    expect(authErrorMessage({ code: 'auth/user-not-found' })).toBe(wrong);
    expect(authErrorMessage({ code: 'auth/invalid-credential' })).toBe(wrong);
  });

  it('maps common sign-up errors', () => {
    expect(authErrorMessage({ code: 'auth/email-already-in-use' })).toContain('already exists');
    expect(authErrorMessage({ code: 'auth/weak-password' })).toContain('6 characters');
    expect(authErrorMessage({ code: 'auth/too-many-requests' })).toContain('Too many attempts');
  });

  it('passes through offline and timeout messages', () => {
    expect(authErrorMessage(new OfflineError())).toContain('offline');
    expect(authErrorMessage(new WriteTimeoutError())).toContain('did not confirm');
  });

  it('maps a Firestore permission error', () => {
    expect(authErrorMessage({ code: 'permission-denied' })).toContain('rejected');
  });

  it('never shows raw SDK text for unknown errors', () => {
    expect(authErrorMessage(new Error('Firebase: Error (auth/internal-error).'))).toBe(
      GENERIC_ERROR,
    );
    expect(authErrorMessage({ code: 'auth/something-new' })).toBe(GENERIC_ERROR);
    expect(authErrorMessage(undefined)).toBe(GENERIC_ERROR);
  });
});
