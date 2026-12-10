/** The parts of a NetInfo state this app reads. Kept separate so it is testable without native code. */
export type ConnectionState = {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
};

/**
 * Treats the device as online unless NetInfo says it is definitely not. `null` means unknown,
 * which happens briefly at start-up, and must not show the offline banner.
 */
export function isStateOnline(state: ConnectionState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}
