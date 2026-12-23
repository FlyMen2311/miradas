import type { Card, Cards } from '../../encounters/application/cards';
import { keepInTouch } from '../../encounters/domain/can-meet';
import { readPlace } from '../domain/chat-place';
import type { Message } from '../domain/message';
import type { Chat, ChatStore } from './ports';

export type ChatCard = Card & { last?: Message; unread: number; opened: boolean };

/** With whom one has looked at each other, the latest chat first (FR-007). */
export class SeeChats {
  constructor(
    private readonly chats: ChatStore,
    private readonly cards: Cards,
  ) {}

  /** Null if the place is not one of this list. */
  async page(userId: string, after?: string): Promise<{ chats: ChatCard[]; next?: string } | null> {
    if (after !== undefined && !readPlace(after)) return null;
    const { people, next } = await this.cards.page(
      userId,
      (limit, from) =>
        this.chats.chats(
          userId,
          limit,
          from === undefined ? undefined : (readPlace(from) ?? undefined),
        ),
      keepInTouch,
      about,
      after,
    );
    return next === undefined ? { chats: people } : { chats: people, next };
  }

  async one(userId: string, id: string): Promise<ChatCard | null> {
    const chat = await this.chats.find(userId, id);
    return chat && this.cards.card(userId, chat, keepInTouch, about);
  }
}

const about = ({ last, unread, opened }: Chat) =>
  last ? { last, unread, opened } : { unread, opened };
