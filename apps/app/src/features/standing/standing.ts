import type { Standing } from '@miradas/api-client';
import {
  acceptRules,
  client,
  getStanding,
  seeMeasure,
  seeReportAnswers,
} from '@miradas/api-client';
import { useEffect, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { Latest } from '@/features/api/latest';
import { useSignedOut } from '@/features/auth/use-signed-out';
import { ask } from '@/features/chat/chats';
import { live } from '@/features/live/use-live';
import type { Later } from './standing-state';

const EVERY_MS = 30_000;
/** The refusals that the notices of this screen explain. */
const EXPLAINED = new Set(['SUSPENDED', 'UNDER_REVIEW', 'RULES_REQUIRED']);

class OwnStanding extends Latest<Standing> {
  /** Whether it has been asked for: without an answer the app goes on, and the server still refuses what it must. */
  asked = false;
  later: ReadonlySet<Later> = new Set();

  /** Shows again what had been left for later. */
  bringBack(): void {
    this.later = new Set();
    this.tell();
  }
}

export const standing = new OwnStanding(async () => {
  const answer = await ask((signal) => getStanding({ signal }));
  const first = !standing.asked;
  standing.asked = true;
  // Also without an answer: someone is waiting to know that there is none.
  if (first && !answer?.data) standing.tell();
  return answer?.data ?? null;
});

export function putOff(which: Later) {
  standing.later = new Set([...standing.later, which]);
  standing.tell();
}

/** Whatever was tried and refused is explained at once, even if it had been read before. */
client.interceptors.response.use(async (response) => {
  if (response.status !== 403) return response;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  const code = (body as { code?: string } | null)?.code ?? '';
  if (EXPLAINED.has(code)) {
    void standing.refresh().then(() => {
      if (code === 'UNDER_REVIEW') standing.bringBack();
    });
  }
  return response;
});

const done = (status: number | undefined) => status === 204;

/** The three say whether it was kept; what is shown next comes from the server. */
export async function accept(version: number): Promise<boolean> {
  const answer = await ask((signal) => acceptRules({ body: { version }, signal }));
  // A newer version is read again: the answer brings its number.
  await standing.refresh();
  return done(answer?.response?.status) || answer?.response?.status === 409;
}

export async function read(id: string): Promise<boolean> {
  const answer = await ask((signal) => seeMeasure({ path: { id }, signal }));
  await standing.refresh();
  return done(answer?.response?.status) || answer?.response?.status === 404;
}

export async function readAnswers(): Promise<boolean> {
  const answer = await ask((signal) => seeReportAnswers({ signal }));
  await standing.refresh();
  return done(answer?.response?.status);
}

/** Asks on opening, on coming back, when the server pushes something and from time to time; forgets on signing out. */
export function useStandingOf(signedIn: boolean | undefined) {
  useEffect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (AppState.currentState === 'active') void standing.refresh();
    };
    // What was left for later comes back each time the app opens.
    standing.bringBack();
    refresh();
    const timer = setInterval(refresh, EVERY_MS);
    const subscription = AppState.addEventListener('change', refresh);
    const silence = live.listen(refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
      silence();
    };
  }, [signedIn]);
  useSignedOut(signedIn, () => {
    standing.asked = false;
    standing.later = new Set();
    standing.clear();
  });
}

export const useStanding = () => useSyncExternalStore(standing.subscribe, () => standing.state);
/** Not before the rules, which would have the first question and its keyboard under them. */
export const useMayStart = () =>
  useSyncExternalStore(
    standing.subscribe,
    () => standing.asked && standing.state?.rulesAccepted !== false,
  );
export const useLater = () => useSyncExternalStore(standing.subscribe, () => standing.later);

/** What to say of something that could not be done: while out of sight, that is why, and not the connection. */
export function useFailed(): string {
  const { t } = useTranslation();
  return t(useStanding()?.state === 'hidden' ? 'standing.refused' : 'nearby.failed');
}
