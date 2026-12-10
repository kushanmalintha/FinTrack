import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';

import { isOnline } from '@/lib/connectivity';
import { OfflineError } from '@/lib/write-guard';

import { auth } from './firebase';

export type AuthUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
};

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, email: user.email, displayName: user.displayName };
}

function requireOnline() {
  if (!isOnline()) {
    throw new OfflineError();
  }
}

/** The signed-in user right now, including a display name saved after the last auth event. */
export function currentAuthUser(): AuthUser | null {
  return auth.currentUser ? toAuthUser(auth.currentUser) : null;
}

export function subscribeAuth(onChange: (user: AuthUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => onChange(user ? toAuthUser(user) : null));
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  requireOnline();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName });
  return toAuthUser(credential.user);
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  requireOnline();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return toAuthUser(credential.user);
}

export async function sendResetEmail(email: string): Promise<void> {
  requireOnline();
  await sendPasswordResetEmail(auth, email);
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}
