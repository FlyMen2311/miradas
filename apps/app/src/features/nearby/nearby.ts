import { getNearby, type NearbyPerson } from '@miradas/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { NearbyList } from './nearby-state';

const EVERY_MS = 30_000;

export const nearby = new NearbyList<NearbyPerson>(async (after) => {
  const answer = await answered((signal) =>
    getNearby({ signal, ...(after ? { query: { after } } : {}) }),
  );
  if (answer?.response?.status === 401) void authClient.signOut();
  return answer?.data ?? null;
});

/** Up to date while it is looked at: on arriving, on coming back to the app and every 30 s (research D12). */
export function useNearby() {
  const state = useSyncExternalStore(nearby.subscribe, () => nearby.state);

  // The first reading does not wait for the focus (see use-me.ts). It starts from nothing, as those of the last time may
  // no longer be there; on leaving nothing is cleared, as another screen may already be showing them (use-signed-out.ts).
  useEffect(() => {
    nearby.clear();
    void nearby.refresh();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const refresh = () => {
        if (AppState.currentState === 'active') void nearby.refresh();
      };
      refresh();
      const timer = setInterval(refresh, EVERY_MS);
      const subscription = AppState.addEventListener('change', refresh);
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, []),
  );
  return state;
}
