import type { Cards } from '../../encounters/application/cards';
import { openChat } from './open-chat';
import type { ChatStore } from './ports';

/** Only for who reads: the other one is not told, in any way (FR-005). */
export class ReadChat {
  constructor(
    private readonly chats: ChatStore,
    private readonly cards: Cards,
  ) {}

  async execute(
    userId: string,
    id: string,
    body: unknown,
  ): Promise<'done' | 'INVALID' | 'NOT_FOUND'> {
    const number = parseNumber(body);
    if (number === null) return 'INVALID';
    if (!(await openChat(this.chats, this.cards, userId, id))) return 'NOT_FOUND';
    await this.chats.read(userId, id, number);
    return 'done';
  }
}

function parseNumber(body: unknown): number | null {
  if (body === null || typeof body !== 'object' || Object.keys(body).join() !== 'number')
    return null;
  const { number } = body as { number: unknown };
  return Number.isSafeInteger(number) && (number as number) >= 0 ? (number as number) : null;
}
