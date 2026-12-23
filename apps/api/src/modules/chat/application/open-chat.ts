import type { Cards } from '../../encounters/application/cards';
import { keepInTouch } from '../../encounters/domain/can-meet';
import type { Chat, ChatStore } from './ports';

/** The chat, only for the two who are in it and while they may write to each other (FR-001, FR-002). */
export async function openChat(
  chats: ChatStore,
  cards: Cards,
  userId: string,
  id: string,
): Promise<Chat | null> {
  const chat = await chats.find(userId, id);
  return chat && (await cards.isAllowed(userId, chat.person, keepInTouch)) ? chat : null;
}
