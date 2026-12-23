import type { Cards } from '../../encounters/application/cards';
import type { Message } from '../domain/message';
import { openChat } from './open-chat';
import type { ChatStore, Which } from './ports';

const PAGE = 50;

export class SeeChat {
  constructor(
    private readonly chats: ChatStore,
    private readonly cards: Cards,
  ) {}

  async messages(
    userId: string,
    id: string,
    which: Which,
  ): Promise<{ messages: Message[]; more: boolean } | null> {
    if (!(await openChat(this.chats, this.cards, userId, id))) return null;
    // One more says if there are others.
    const found = await this.chats.messages(userId, id, which, PAGE + 1);
    const more = found.length > PAGE;
    if (!more) return { messages: found, more };
    return { messages: which.after === undefined ? found.slice(1) : found.slice(0, PAGE), more };
  }
}
