import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import VisibilityService from '../../../modules/visibility-service';
import { MOVING_MS } from './interval';

/** The same name as in VisibilityServicePackage.kt. */
const TASK = 'visibility';

type Notice = { title: string; body: string; hide: string };
type Following = { notice: Notice; onLocation: (location: Location.LocationObject) => void };

/**
 * Only in memory, which lasts as long as the service, also with the app closed. If the system kills the app and starts the
 * service again, it is not there: nobody becomes visible again on their own, so it stops. The module does it first (research D15).
 */
let following: Following | undefined;

// Defined as the app loads (index.js): the system may call it without any screen.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (!following) return stopLocations();
  // The system may have drawn the notification again without it.
  VisibilityService?.addButton(TASK, following.notice.hide);
  const latest = data?.locations.at(-1);
  if (!error && latest) following.onLocation(latest);
});

const optionsOf = ({ title, body }: Notice, every: number) => ({
  accuracy: Location.Accuracy.High,
  timeInterval: every,
  distanceInterval: 0,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: title,
    notificationBody: body,
    killServiceOnDestroy: false,
  },
});

/**
 * Follows the phone's location, also while it is locked, with only the «while using the app» permission: that is why it
 * can only start with the app open, and why the system shows that it is on (spec 003, research D1). On Android it goes on
 * when the app is closed, until the time, with a button to end it (D15 and D16).
 */
export async function startLocations(
  notice: Notice,
  until: number,
  onLocation: Following['onLocation'],
): Promise<void> {
  following = { notice, onLocation };
  await Location.startLocationUpdatesAsync(TASK, optionsOf(notice, MOVING_MS));
  VisibilityService?.addButton(TASK, notice.hide);
  VisibilityService?.endAt(until);
}

/** Android only: an iPhone decides by itself how often. If it cannot be changed, it goes on as it was. */
export async function lookEvery(ms: number): Promise<void> {
  if (!following) return;
  await VisibilityService?.setOptions(TASK, optionsOf(following.notice, ms)).catch(() => {});
  // With the app open, that draws the notification again without its button.
  if (following) VisibilityService?.addButton(TASK, following.notice.hide);
}

/** The button of the notification, and the time, which comes even if no position does. */
export function onSystem(hide: () => void, time: () => void): void {
  VisibilityService?.addListener('onHide', hide);
  VisibilityService?.addListener('onTime', time);
}

export async function stopLocations(): Promise<void> {
  following = undefined;
  VisibilityService?.forgetEnd();
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) {
    await Location.stopLocationUpdatesAsync(TASK);
  }
}
