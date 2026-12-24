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
import { useSignedOut } from '@/features/auth/use-signed-out';
import { ask, chats, endedChats, forgetChats } from '@/features/chat/chats';
import { live } from '@/features/live/use-live';
import { nearby } from '@/features/nearby/nearby';
import { NearbyList, type Page } from '@/features/nearby/nearby-state';
import { LooksCounts } from './looks-state';

/** A look has to be seen within 10 seconds with the app open (SC-002). */
const EVERY_MS = 8_000;

const read = async <T>(run: Parameters<typeof ask<T>>[0]): Promise<T | null> =>
  (await ask(run))?.data ?? null;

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
  Promise.all([received.refresh(), chats.refresh(), sent.refresh(), endedChats.refresh()]);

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
    const silence = live.listen(refresh);
    return () => {
      clearInterval(timer);
      silence();
      subscription.remove();
    };
  }, [signedIn]);
  useSignedOut(signedIn, () => {
    for (const store of [looks, received, sent, nearby]) store.clear();
    forgetChats();
    meeting.person = undefined;
    meeting.opened.clear();
  });
}

export const useLooks = () => useSyncExternalStore(looks.subscribe, () => looks.state);

/** The lists, read again on arriving, on coming back to the app and when there is something new. */
export function useLists() {
  const counts = useLooks();
  useFocusEffect(
    // biome-ignore lint/correctness/useExhaustiveDependencies: other numbers mean other people.
    useCallback(() => {
      void refreshLists();
      const subscription = AppState.addEventListener('change', whenActive(refreshLists));
      // A second message in the same chat does not change the numbers.
      const again = whenActive(() => chats.refresh());
      const silence = live.listen(again);
      const timer = setInterval(again, EVERY_MS);
      return () => {
        subscription.remove();
        silence();
        clearInterval(timer);
      };
    }, [counts]),
  );
  return {
    received: useSyncExternalStore(received.subscribe, () => received.state),
    chats: useSyncExternalStore(chats.subscribe, () => chats.state),
    ended: useSyncExternalStore(endedChats.subscribe, () => endedChats.state),
    sent: useSyncExternalStore(sent.subscribe, () => sent.state),
  };
}
