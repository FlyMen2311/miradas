import type { Cards } from '../../encounters/application/cards';
import { type Message, parseText } from '../domain/message';
import { openChat } from './open-chat';
import type { ChatStore, Notices } from './ports';

export type SendResult =
  { message: Message } | { wait: number } | 'INVALID' | 'NOT_FOUND' | 'WAIT_FOR_ANSWER';

export class SendMessage {
  constructor(
    private readonly chats: ChatStore,
    private readonly cards: Cards,
    private readonly notices: Notices,
    private readonly clock: () => Date,
  ) {}

  async execute(userId: string, chat: string, id: string, body: unknown): Promise<SendResult> {
    if (!(await openChat(this.chats, this.cards, userId, chat))) return 'NOT_FOUND';
    const text = parseText(body);
    if (text === null) return 'INVALID';
    const sent = await this.chats.send(userId, chat, id, text, this.clock());
    if (sent === 'gone') return 'NOT_FOUND';
    if (sent === 'unanswered') return 'WAIT_FOR_ANSWER';
    if ('wait' in sent) return sent;
    // Their other phones too.
    this.notices.tell([sent.person, userId], chat);
    return { message: sent.message };
  }
}
