import { isOnline } from '@/lib/connectivity';
import { guardedWrite } from '@/lib/write-guard';

/** Wraps every Firestore write (D-007, FR-100): blocked offline, bounded by a timeout. */
export function write<T>(operation: () => Promise<T>, timeoutMs?: number): Promise<T> {
  return guardedWrite(operation, { isOnline, timeoutMs });
}
