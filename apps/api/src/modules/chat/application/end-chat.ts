import type { ChatStore } from './ports';

const APART_MS = 30 * 24 * 60 * 60_000;

/** «Deshacer contacto»: it ends for both and nobody is told (FR-008, FR-009). */
export class EndChat {
  constructor(
    private readonly chats: ChatStore,
    private readonly clock: () => Date,
  ) {}

  /** The same whether it was open, had ended or never was. */
  async execute(userId: string, id: string): Promise<void> {
    const chat = await this.chats.find(userId, id);
    if (!chat) return;
    await this.chats.end(userId, chat.person, new Date(this.clock().getTime() + APART_MS));
  }
}
