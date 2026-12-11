/**
 * A thin wrapper over expo-notifications (D-013). Local notifications only (D-001). The module is
 * loaded on first use and every call is guarded, so the app works fully, with in-app notices,
 * if notifications are unavailable or denied (FR-092).
 */
type NotificationsModule = typeof import('expo-notifications');

const CHANNEL_ID = 'budget-alerts';
const REMINDER_CHANNEL_ID = 'recurring-reminders';

let loaded: NotificationsModule | null | undefined;
let configured = false;

function load(): NotificationsModule | null {
  if (loaded !== undefined) return loaded;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('expo-notifications') as NotificationsModule;
  } catch {
    loaded = null;
  }
  return loaded;
}

async function configure(mod: NotificationsModule): Promise<void> {
  if (configured) return;
  configured = true;
  mod.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  await mod.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Budget alerts',
    importance: mod.AndroidImportance.DEFAULT,
  });
  await mod.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Bill reminders',
    importance: mod.AndroidImportance.DEFAULT,
  });
}

/**
 * Asks for notification permission if it has not been decided, and says whether it is granted.
 * Call it in context, when the user first sets a budget (FR-092). Never throws.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const mod = load();
    if (!mod) return false;
    await configure(mod);
    const current = await mod.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await mod.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Shows a local notification if permission is already granted. Never asks, never throws. */
export async function showLocalNotification(title: string, body: string): Promise<void> {
  try {
    const mod = load();
    if (!mod) return;
    await configure(mod);
    if (!(await mod.getPermissionsAsync()).granted) return;
    await mod.scheduleNotificationAsync({
      content: { title, body },
      trigger: { channelId: CHANNEL_ID },
    });
  } catch {
    // The in-app notice is the guaranteed channel; a failed notification is not an error.
  }
}

/**
 * Schedules a local notification at a time (FR-072). Does nothing, and returns false, if
 * permission is not granted or the time has passed. Never asks, never throws.
 */
export async function scheduleLocalNotificationAt(
  identifier: string,
  title: string,
  body: string,
  when: Date,
): Promise<boolean> {
  try {
    if (when.getTime() <= Date.now()) return false;
    const mod = load();
    if (!mod) return false;
    await configure(mod);
    if (!(await mod.getPermissionsAsync()).granted) return false;
    await mod.scheduleNotificationAsync({
      identifier,
      content: { title, body },
      trigger: {
        type: mod.SchedulableTriggerInputTypes.DATE,
        date: when,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/** Cancels every scheduled notification whose identifier starts with the prefix. Never throws. */
export async function cancelScheduledWithPrefix(prefix: string): Promise<void> {
  try {
    const mod = load();
    if (!mod) return;
    const scheduled = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith(prefix))
        .map((n) => mod.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {
    // Reminders are best effort; the rules and transactions are the source of truth.
  }
}
