import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { isTagged, withdrawn } from './notice';

export const TASK = 'withdraw-notice';

// The app's entry (index.js) loads this file: with the app closed the system runs it without any screen, and the screens'
// modules are not loaded then.
TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
  const tag = data && 'data' in data ? withdrawn(dataOf(data.data)) : null;
  if (tag) await dismiss(tag);
});

/** What the server sent, wherever each system leaves it. */
function dataOf(data: Record<string, unknown>): unknown {
  const inside = data.body ?? data.dataString;
  if (typeof inside !== 'string') return inside ?? data;
  try {
    return JSON.parse(inside);
  } catch {
    return data;
  }
}

/** Takes away from this phone the notices with those tags. */
export async function dismiss(...tags: string[]): Promise<void> {
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    const own = shown
      .map(({ request }) => request.identifier)
      .filter((identifier) => tags.some((tag) => isTagged(identifier, tag)));
    await Promise.all(own.map((one) => Notifications.dismissNotificationAsync(one)));
  } catch {
    // It stays there: touching it opens what it says, which is no longer new.
  }
}
