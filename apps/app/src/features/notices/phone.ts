import { forgetPhone, registerPhone } from '@miradas/api-client';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { answered } from '@/features/api/answered';
import i18n from '@/i18n';
import { CHANNELS, type Permission } from './notice';
import { TASK } from './withdraw-task';

const ASKED = 'miradas.notices-asked';

// With the app in front, what is new is already on the screen (FR-009).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Before anything can arrive: Android drops what has no channel. */
export async function prepare(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      for (const channel of CHANNELS) {
        await Notifications.setNotificationChannelAsync(channel, {
          name: i18n.t(`notices.${channel}`),
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
    }
    await Notifications.registerTaskAsync(TASK);
  } catch {
    // Without them there are no notices, and the app goes on.
  }
}

export async function readPermission(): Promise<Permission> {
  const { granted, canAskAgain, status } = await Notifications.getPermissionsAsync();
  if (granted) return 'allowed';
  return status === 'undetermined' || canAskAgain ? 'ask' : 'blocked';
}

export async function askPermission(): Promise<Permission> {
  await Notifications.requestPermissionsAsync();
  return readPermission();
}

export const wasAsked = async () => (await SecureStore.getItemAsync(ASKED)) !== null;
export const setAsked = () => SecureStore.setItemAsync(ASKED, '1');

// One after the other: signing out and in again must not end with the phone forgotten.
let last: Promise<void> = Promise.resolve();
const inTurn = (run: () => Promise<void>) => {
  last = last.then(run, run);
  return last;
};

/** Says to the server that this phone gets the notices of this session. Asked again each time the app opens. */
export const register = (token?: string) => inTurn(() => tellServer(token));

/**
 * When Google or Apple give this phone another identifier. It comes with it: asking for it here would, on iPhone, announce
 * it again without end. Expo Go has none and refuses: there it never happens.
 */
export function onNewToken(run: (token: string) => void): () => void {
  try {
    const subscription = Notifications.addPushTokenListener(({ data }) => run(String(data)));
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}

/** On signing out: the server has already forgotten this phone; so do Google or Apple, and nothing stays on it. */
export const forget = () => inTurn(forgetHere);

async function tellServer(known?: string): Promise<void> {
  try {
    if ((await readPermission()) !== 'allowed') {
      // Taken back in the settings: nothing is kept of this phone.
      await answered((signal) => forgetPhone({ signal }));
      return;
    }
    // With a limit, as whatever comes next waits for its turn.
    const token =
      known ?? (await answered(() => Notifications.getDevicePushTokenAsync()))?.data?.toString();
    if (!token) return;
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    await answered((signal) => registerPhone({ body: { platform, token }, signal }));
  } catch {
    // A build without its Firebase file, or without a connection: the next time the app opens.
  }
}

async function forgetHere(): Promise<void> {
  await Promise.all([
    answered(() => Notifications.dismissAllNotificationsAsync()),
    answered(() => Notifications.unregisterForNotificationsAsync()),
  ]);
}
