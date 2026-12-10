import { guardedWrite, OfflineError, WriteTimeoutError } from '../write-guard';
import { isStateOnline } from '../connectivity-state';

describe('guardedWrite', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('returns the result when online and the write succeeds', async () => {
    const write = jest.fn().mockResolvedValue('ok');
    await expect(guardedWrite(write, { isOnline: () => true })).resolves.toBe('ok');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('rejects with OfflineError and never calls the write when offline', async () => {
    const write = jest.fn().mockResolvedValue('ok');
    await expect(guardedWrite(write, { isOnline: () => false })).rejects.toBeInstanceOf(
      OfflineError,
    );
    expect(write).not.toHaveBeenCalled();
  });

  it('rejects with WriteTimeoutError when the write never settles', async () => {
    const write = () => new Promise<never>(() => {});
    const promise = guardedWrite(write, { isOnline: () => true, timeoutMs: 5000 });
    const assertion = expect(promise).rejects.toBeInstanceOf(WriteTimeoutError);
    await jest.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it('uses a 10 second timeout by default', async () => {
    const write = () => new Promise<never>(() => {});
    const promise = guardedWrite(write, { isOnline: () => true });
    const assertion = expect(promise).rejects.toBeInstanceOf(WriteTimeoutError);
    await jest.advanceTimersByTimeAsync(9999);
    let settled = false;
    promise.catch(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await assertion;
  });

  it('passes through the error when the write itself fails', async () => {
    const error = new Error('permission-denied');
    await expect(guardedWrite(() => Promise.reject(error), { isOnline: () => true })).rejects.toBe(
      error,
    );
  });

  it('clears the timer after a successful write', async () => {
    await guardedWrite(() => Promise.resolve(1), { isOnline: () => true });
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('isStateOnline', () => {
  it('is online when connected and reachable', () => {
    expect(isStateOnline({ isConnected: true, isInternetReachable: true })).toBe(true);
  });

  it('is online while the state is still unknown', () => {
    expect(isStateOnline({ isConnected: null, isInternetReachable: null })).toBe(true);
    expect(isStateOnline({ isConnected: true, isInternetReachable: null })).toBe(true);
  });

  it('is offline when disconnected or the internet is unreachable', () => {
    expect(isStateOnline({ isConnected: false, isInternetReachable: false })).toBe(false);
    expect(isStateOnline({ isConnected: true, isInternetReachable: false })).toBe(false);
    expect(isStateOnline({ isConnected: false, isInternetReachable: null })).toBe(false);
  });
});
