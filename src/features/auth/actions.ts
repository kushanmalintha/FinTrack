import {
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  validate,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
} from '@/domain/auth-schemas';
import { sendResetEmail, signInWithEmail, signOutUser, signUpWithEmail } from '@/data/auth';

import { authErrorMessage, errorCode } from './auth-errors';

export type ActionResult =
  { ok: true } | { ok: false; error?: string; fieldErrors?: Partial<Record<string, string>> };

export async function signIn(input: SignInInput): Promise<ActionResult> {
  const parsed = validate(signInSchema, input);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await signInWithEmail(parsed.data.email, parsed.data.password);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function signUp(input: SignUpInput): Promise<ActionResult> {
  const parsed = validate(signUpSchema, input);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await signUpWithEmail(parsed.data.displayName, parsed.data.email, parsed.data.password);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

/**
 * Sends a reset email (FR-003). Succeeds for an unknown address too, so the screen cannot be
 * used to find out which emails have accounts.
 */
export async function requestPasswordReset(input: ResetPasswordInput): Promise<ActionResult> {
  const parsed = validate(resetPasswordSchema, input);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };
  try {
    await sendResetEmail(parsed.data.email);
    return { ok: true };
  } catch (error) {
    if (errorCode(error) === 'auth/user-not-found') return { ok: true };
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function signOut(): Promise<ActionResult> {
  try {
    await signOutUser();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}
