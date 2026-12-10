import type { Persistence } from 'firebase/auth';

/**
 * Firebase ships `getReactNativePersistence` in its React Native build, which Metro picks at
 * runtime, but its default TypeScript types omit it. This declares it for the type checker only.
 */
declare module 'firebase/auth' {
  interface ReactNativeAsyncStorage {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  }
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
