/**
 * Write guard (D-007, FR-100). The Firebase JS SDK on React Native queues offline writes in
 * memory only, and an offline write's promise never resolves. So every write checks
 * connectivity first and is raced against a timeout. Never assume success after a timeout.
 */

export const DEFAULT_WRITE_TIMEOUT_MS = 10_000;

export class OfflineError extends Error {
  constructor() {
    super('You are offline. Connect to the internet and try again.');
    this.name = 'OfflineError';
  }
}

export class WriteTimeoutError extends Error {
  constructor() {
    super('The server did not confirm the change in time.');
    this.name = 'WriteTimeoutError';
  }
}

export type GuardOptions = {
  isOnline: () => boolean;
  timeoutMs?: number;
};

/**
 * Runs `write` only when online. Rejects with OfflineError before calling it when offline, and
 * with WriteTimeoutError if it does not settle in time. After a timeout the write may still
 * reach the server later, so callers must treat the outcome as unknown and re-read.
 */
export async function guardedWrite<T>(write: () => Promise<T>, options: GuardOptions): Promise<T> {
  if (!options.isOnline()) {
    throw new OfflineError();
  }
  const timeoutMs = options.timeoutMs ?? DEFAULT_WRITE_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WriteTimeoutError()), timeoutMs);
  });
  try {
    return await Promise.race([write(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
