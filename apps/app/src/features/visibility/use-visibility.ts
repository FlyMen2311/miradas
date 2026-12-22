import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { visibility } from './visibility';
import { isUntold } from './visibility-state';

const RETRY_MS = 30_000;

export const useVisibility = () =>
  useSyncExternalStore(visibility.subscribe, () => visibility.state);

/** Keeps this phone's visibility up to date while someone is signed in, and ends it with the session. */
export function useVisibilityOf(signedIn: boolean | undefined) {
  const state = useVisibility();
  const untold = isUntold(state);

  useEffect(() => {
    if (signedIn === undefined) return;
    if (!signedIn) {
      void visibility.forget();
      return;
    }
    void visibility.refresh();
    const subscription = AppState.addEventListener('change', (now) => {
      if (now === 'active') void visibility.refresh();
    });
    return () => subscription.remove();
  }, [signedIn]);

  // Hidden without a connection: the server is told as soon as it can be reached.
  useEffect(() => {
    if (!signedIn || !untold) return;
    const timer = setInterval(() => void visibility.refresh(), RETRY_MS);
    return () => clearInterval(timer);
  }, [signedIn, untold]);
}
