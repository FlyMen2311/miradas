import {
  getLooks,
  getMutualLooks,
  getReceivedLooks,
  getSentLooks,
  type MutualPerson,
  type Person,
} from '@miradas/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { NearbyList, type Page } from '@/features/nearby/nearby-state';
import { LooksCounts } from './looks-state';

/** A look has to be seen within 10 seconds with the app open (SC-002). */
const EVERY_MS = 8_000;

type Answer<T> = { data?: T | undefined; response?: Response | undefined };

async function read<T>(ask: (signal: AbortSignal) => Promise<Answer<T>>): Promise<T | null> {
  const answer = await answered(ask);
  if (answer?.response?.status === 401) void authClient.signOut();
  return answer?.data ?? null;
}

const from = (after?: string) => (after ? { query: { after } } : {});

export const looks = new LooksCounts(() => read((signal) => getLooks({ signal })));
export const received = new NearbyList<Person>((after) =>
  read((signal) => getReceivedLooks({ signal, ...from(after) })),
);
export const sent = new NearbyList<Person>((after) =>
  read((signal) => getSentLooks({ signal, ...from(after) })),
);
const mutualPage = (after?: string): Promise<Page<MutualPerson> | null> =>
  read((signal) => getMutualLooks({ signal, ...from(after) }));
export const mutual = new NearbyList<MutualPerson>(mutualPage);

/** «Os habéis mirado» shows this one. Those already opened are not opened again if the server could not be told. */
export const meeting: { person?: MutualPerson; opened: Set<string> } = { opened: new Set() };

/** Someone who has looked back and has not been opened yet, wherever they are in the list; null if it could not be read. */
export async function newMutual(): Promise<MutualPerson | undefined | null> {
  for (let after: string | undefined; ; ) {
    const page = await mutualPage(after);
    if (!page) return null;
    const found = page.people.find((person) => person.new && !meeting.opened.has(person.id));
    if (found || !page.next) return found;
    after = page.next;
  }
}

export const refreshLists = () =>
  Promise.all([received.refresh(), mutual.refresh(), sent.refresh()]);

const whenActive = (run: () => unknown) => () => {
  if (AppState.currentState === 'active') void run();
};

/** Asks how many there are while the app is in front, and forgets everything on signing out. */
export function useLooksOf(signedIn: boolean | undefined) {
  useEffect(() => {
    if (!signedIn) return;
    const refresh = whenActive(() => looks.refresh());
    refresh();
    const timer = setInterval(refresh, EVERY_MS);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
      for (const store of [looks, received, sent, mutual]) store.clear();
      meeting.person = undefined;
      meeting.opened.clear();
    };
  }, [signedIn]);
}

export const useLooks = () => useSyncExternalStore(looks.subscribe, () => looks.state);

/** The three lists, read again on arriving, on coming back to the app and when the numbers change. */
export function useLists() {
  const counts = useLooks();
  useFocusEffect(
    // biome-ignore lint/correctness/useExhaustiveDependencies: other numbers mean other people.
    useCallback(() => {
      void refreshLists();
      const subscription = AppState.addEventListener('change', whenActive(refreshLists));
      return () => subscription.remove();
    }, [counts]),
  );
  return {
    received: useSyncExternalStore(received.subscribe, () => received.state),
    mutual: useSyncExternalStore(mutual.subscribe, () => mutual.state),
    sent: useSyncExternalStore(sent.subscribe, () => sent.state),
  };
}
