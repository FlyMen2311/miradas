import type { Cards } from '../../encounters/application/cards';
import {
  type CoincidenceStore,
  type LookStore,
  Unavailable,
  type VisibilityStore,
} from '../../encounters/application/ports';
import { canMeet, keepInTouch } from '../../encounters/domain/can-meet';
import { COINCIDENCE } from '../domain/coincidence-notice';
import type { Kind } from '../domain/notice';
import type { NoticeStore } from './ports';
import type { Announced } from './send-due';

type Chats = {
  find(userId: string, id: string): Promise<{ person: string; unread: number } | null>;
};

/** The same rules that decide what the app shows, asked again just before telling (FR-007). */
export function createAnnounced({
  looks,
  chats,
  met,
  visible,
  cards,
  notices,
}: {
  looks: LookStore;
  chats: Chats;
  met: CoincidenceStore;
  visible: VisibilityStore;
  cards: Cards;
  notices: NoticeStore;
}): Record<Kind, Announced> {
  const pair: Announced = async ({ person, about }) => {
    const found = await looks.findMutual(person, about);
    if (!found?.new) return 'over';
    return (await cards.isAllowed(person, found.person, keepInTouch)) ? 'tell' : 'over';
  };

  return {
    mutual: pair,
    again: pair,

    async account({ person, about }, now) {
      // Seeing it in the app takes the notice away, so whatever is left is news. The reminder, only while it is needed.
      if (about !== 'age') return 'tell';
      return (await notices.stillHasToProveAge(person, now)) ? 'tell' : 'over';
    },

    async look({ person, about }, now) {
      const found = await looks.findReceived(person, about, now);
      return found && (await cards.isAllowed(person, found.person, canMeet)) ? 'tell' : 'over';
    },

    async message({ person, about }) {
      const chat = await chats.find(person, about);
      if (!chat?.unread) return 'over';
      return (await cards.isAllowed(person, chat.person, keepInTouch)) ? 'tell' : 'over';
    },

    async coincidence({ person, about }, now) {
      const found = await met.find(person, about, now);
      if (!found || found.dismissed || found.mutual) return 'over';
      if (!(await cards.isAllowed(person, found.person, canMeet))) return 'over';
      if (await areTogether(visible, person, found.person)) {
        return new Date(now.getTime() + COINCIDENCE.apartMs);
      }
      const since = new Date(now.getTime() - COINCIDENCE.betweenMs);
      const first = await notices.tellCoincidence(person, now, since);
      return first ? 'tell' : new Date(now.getTime() + COINCIDENCE.apartMs);
    },
  };
}

async function areTogether(visible: VisibilityStore, a: string, b: string): Promise<boolean> {
  try {
    return (await visible.togetherNow([[a, b]]))[0] ?? true;
  } catch (error) {
    if (error instanceof Unavailable) return true;
    throw error;
  }
}
