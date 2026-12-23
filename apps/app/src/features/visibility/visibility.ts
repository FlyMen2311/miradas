import { becomeVisible, getVisibility, hide, putPosition } from '@miradas/api-client';
import * as SecureStore from 'expo-secure-store';
import i18n from 'i18next';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { lookEvery, onSystem, startLocations, stopLocations } from './location-task';
import { type Kept, Visibility } from './visibility-state';

const KEPT = 'miradas.visibility';

/** The session of the turn, in memory: with the phone locked the secure store cannot be read (research D4). */
let cookie: string | undefined;
/** The server answered that it cannot reach its position store. */
let storeDown = false;
const headers = async () => ({ cookie: cookie ?? (await authClient.getCookie()) });

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });

/** This phone's visibility, one for the whole app: it goes on while screens come and go. */
export const visibility = new Visibility({
  server: {
    async start(minutes) {
      const answer = await answered(async (signal) => {
        cookie = await authClient.getCookie();
        return becomeVisible({ body: { minutes }, signal });
      });
      if (answer?.data?.id) return { id: answer.data.id };
      const status = answer?.response?.status;
      if (status === 403) return 'refused';
      return status === 409 ? 'incomplete' : 'offline';
    },
    async read() {
      const { data } = (await answered((signal) => getVisibility({ signal }))) ?? {};
      if (!data) return null;
      const { visible, id, until } = data;
      return { current: visible && id && until ? { id, until: Date.parse(until) } : null };
    },
    async hide() {
      const answer = await answered(async (signal) => hide({ headers: await headers(), signal }));
      // Of this turn only: after signing in again it would be the one of a closed session.
      cookie = undefined;
      const status = answer?.response?.status;
      storeDown = status === 503;
      // Without a session there is nobody to hide.
      return status === 204 || status === 401;
    },
    async send(id, { latitude, longitude, accuracy }, simulated) {
      const answer = await answered(async (signal) =>
        putPosition({
          headers: await headers(),
          body: { visibilityId: id, latitude, longitude, accuracy, simulated },
          signal,
        }),
      );
      const status = answer?.response?.status;
      if (status === 204) return 'sent';
      return status === 409 || status === 401 ? 'ended' : 'lost';
    },
  },
  locations: {
    start: (onFix, until) =>
      startLocations(
        {
          title: i18n.t('visibility.notification.title'),
          body: i18n.t('visibility.notification.body', { time: timeOf(until) }),
          hide: i18n.t('visibility.hide'),
        },
        until,
        ({ coords, mocked }) => {
          const { latitude, longitude, accuracy } = coords;
          // Without knowing how precise it is, it cannot be relied on.
          if (accuracy !== null) onFix({ latitude, longitude, accuracy }, mocked ?? false);
        },
      ),
    every: lookEvery,
    stop: stopLocations,
  },
  memory: {
    async read() {
      try {
        return JSON.parse((await SecureStore.getItemAsync(KEPT)) ?? 'null') as Kept | null;
      } catch {
        return null;
      }
    },
    async write(kept) {
      try {
        if (kept) await SecureStore.setItemAsync(KEPT, JSON.stringify(kept));
        else await SecureStore.deleteItemAsync(KEPT);
      } catch {
        // A locked iPhone does not let it: on opening the app the reason will be less exact.
      }
    },
  },
  now: Date.now,
});

onSystem(
  () => void visibility.hide(),
  () => void visibility.refresh(),
);

/**
 * Before closing the session. A server without its position store must not prevent it: this phone no longer sends, and
 * the last position stops counting in a minute and a half.
 */
export const hideHere = async () => (await visibility.hide()) || storeDown;
