import * as Notifications from 'expo-notifications';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { opens, shouldExplain, withdrawn } from './notice';
import { forget, onNewToken, prepare, readPermission, register, wasAsked } from './phone';
import { dismiss } from './withdraw-task';

/** This phone gets the notices of whoever is signed in, and forgets them on signing out (FR-012). */
export function useNoticesOf(signedIn: boolean | undefined, ready: boolean) {
  const router = useRouter();
  const touched = Notifications.useLastNotificationResponse();

  useEffect(() => void prepare(), []);

  useEffect(() => {
    if (!signedIn) return;
    const opened = () => {
      void register();
      // What moderation says is over everything else as the app opens.
      void dismiss('account');
    };
    opened();
    const token = onNewToken((token) => void register(token));
    const received = Notifications.addNotificationReceivedListener(({ request }) => {
      const tag = withdrawn(request.content.data);
      if (tag) void dismiss(tag);
    });
    // The permission may have changed in the settings.
    const active = AppState.addEventListener('change', (now) => {
      if (now === 'active') opened();
    });
    return () => {
      token();
      received.remove();
      active.remove();
      void forget();
    };
  }, [signedIn]);

  useEffect(() => {
    // Before the screens exist there is nowhere to go.
    if (!touched || !ready) return;
    // Once: it would open again the next time the app does.
    Notifications.clearLastNotificationResponse();
    const screen = signedIn ? opens(touched.notification.request.content.data) : null;
    if (screen) router.navigate(screen);
  }, [touched, signedIn, ready, router]);
}

/** Whether our own question has to go first; undefined while it is found out. */
export function useNoticesQuestion() {
  const [pending, setPending] = useState<boolean>();
  useEffect(() => {
    Promise.all([readPermission(), wasAsked()]).then(
      ([permission, asked]) => setPending(shouldExplain(permission, asked)),
      () => setPending(false),
    );
  }, []);
  return { pending, done: useCallback(() => setPending(false), []) };
}

/** While a screen shows it, what it announces is no longer news on this phone. */
export function useSeen(...tags: string[]) {
  const all = tags.join(' ');
  useFocusEffect(
    useCallback(() => {
      const seen = () => {
        if (AppState.currentState === 'active') void dismiss(...all.split(' '));
      };
      seen();
      const subscription = AppState.addEventListener('change', seen);
      return () => subscription.remove();
    }, [all]),
  );
}
