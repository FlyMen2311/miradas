import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

const TASK = 'visibility';

/** Only in memory: a task that the system starts again without it has nobody to report to, and stops. */
let receive: ((location: Location.LocationObject) => void) | undefined;

// Defined as the app loads: the system may call it before any screen exists.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (!receive) return stopLocations();
  const latest = data?.locations.at(-1);
  if (!error && latest) receive(latest);
});

/**
 * Follows the phone's location, also while it is locked, with only the «while using the app» permission: that is why it
 * can only start with the app open, and why the system shows that it is on (spec 003, research D1).
 */
export async function startLocations(
  notification: { title: string; body: string },
  onLocation: (location: Location.LocationObject) => void,
): Promise<void> {
  receive = onLocation;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 30_000,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: notification.title,
      notificationBody: notification.body,
      killServiceOnDestroy: true,
    },
  });
}

export async function stopLocations(): Promise<void> {
  receive = undefined;
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) {
    await Location.stopLocationUpdatesAsync(TASK);
  }
}
