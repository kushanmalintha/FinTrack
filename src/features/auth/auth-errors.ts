import { TransactionRuleError } from '@/domain/transactions';
import { OfflineError, WriteTimeoutError } from '@/lib/write-guard';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-login-credentials': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
  'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'Network problem. Check your connection and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/requires-recent-login': 'Please sign in again to continue.',
  'permission-denied': 'The server rejected this change. Please try again.',
  unavailable: 'The server is unreachable. Check your connection and try again.',
};

export const GENERIC_ERROR = 'Something went wrong. Please try again.';

/** The Firebase error code (for example "auth/invalid-credential"), or undefined. */
export function errorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

/** A short message that is safe to show the user. Never exposes raw SDK text. */
export function authErrorMessage(error: unknown): string {
  if (
    error instanceof OfflineError ||
    error instanceof WriteTimeoutError ||
    error instanceof TransactionRuleError
  ) {
    return error.message;
  }
  const code = errorCode(error);
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}
