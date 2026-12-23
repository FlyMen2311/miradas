import type { Tickets } from '../../safety/application/tickets';
import type { ChatStore } from './ports';

export type EndedCard = { id: string; name: string; ticket: string };

/** Those that the other one ended, to be able to report them for 7 days. Neither why nor when (FR-008). */
export class SeeEndedChats {
  constructor(
    private readonly chats: ChatStore,
    private readonly tickets: Tickets,
    private readonly clock: () => Date,
  ) {}

  async execute(userId: string): Promise<EndedCard[]> {
    const now = this.clock();
    const ended = await this.chats.ended(userId, now);
    return ended.map(({ id, name, person }) => ({
      id,
      name,
      ticket: this.tickets.about(userId, person, now),
    }));
  }
}
