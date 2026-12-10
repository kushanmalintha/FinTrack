import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';

import { isStateOnline, type ConnectionState } from './connectivity-state';

let online = true;
let started = false;
const listeners = new Set<() => void>();

function update(state: ConnectionState) {
  const next = isStateOnline(state);
  if (next !== online) {
    online = next;
    listeners.forEach((listener) => listener());
  }
}

function start() {
  if (started) return;
  started = true;
  NetInfo.addEventListener(update);
  void NetInfo.fetch().then(update);
}

/** Current connectivity, for the write guard. */
export function isOnline(): boolean {
  start();
  return online;
}

function subscribe(listener: () => void): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-renders the component when connectivity changes. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}
