import type { Seen } from '../../encounters/application/ports';
import type { Somebody } from '../../safety/domain/ticket';
import type { Place } from '../domain/chat-place';
import type { Message } from '../domain/message';

export const CHAT_STORE = Symbol('ChatStore');
export const NOTICES = Symbol('Notices');

/** Two who have looked at each other, as one of them sees it; `place` says where it is in the list. */
export type Chat = Seen & { place: string; last?: Message; unread: number; opened: boolean };

/** `from` is a number that is not included; with neither, the last ones. */
export type Which = { before?: number; after?: number };

export type Sent =
  | { message: Message; person: string }
  | { wait: number }
  /** Ended meanwhile, or the identifier belongs to another message. */
  | 'gone'
  | 'unanswered';

export type Ended = { id: string; name: string; person: Somebody };

export interface ChatStore {
  chats(userId: string, limit: number, after?: Place): Promise<Chat[]>;
  /** Null for whoever is not one of the two. */
  find(userId: string, id: string): Promise<Chat | null>;
  /** In order. */
  messages(userId: string, chat: string, which: Which, limit: number): Promise<Message[]>;
  /** Sending the same again answers the same and counts nothing. */
  send(userId: string, chat: string, id: string, text: string, now: Date): Promise<Sent>;
  /** It never goes down, nor beyond the last one. */
  read(userId: string, chat: string, number: number): Promise<void>;
  /** For both, and they do not see each other until then. */
  end(userId: string, person: string, until: Date): Promise<void>;
  ended(userId: string, now: Date): Promise<Ended[]>;
  forgetExpired(now: Date): Promise<void>;
}

/** Tells the open phones of someone that there is something new in a chat. Never what. */
export interface Notices {
  tell(people: string[], chat: string): void;
  /** Closes what the person has open, as if their session had ended. */
  cut(person: string): void;
}
