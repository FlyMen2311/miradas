import { PermissionsAndroid, Platform } from 'react-native';

/**
 * For the notice that one is visible (research D3). If it is refused everything works, and Android still lists the app
 * as active.
 */
export async function askNotifications(): Promise<void> {
  if (Number(Platform.Version) >= 33) {
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
  }
}
