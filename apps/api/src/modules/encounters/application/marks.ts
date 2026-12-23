import { canMeet, keepInTouch } from '../domain/can-meet';
import type { Cards } from './cards';
import type { CoincidenceStore, MarkStore } from './ports';

export type MarkCard = { id: string; ticket: string; name: string; expiresAt: Date };

/**
 * The secret marks of whoever asks (spec 006). No answer here depends on the other person's marks, nor on whether they
 * have the second chance on.
 */
export class Marks {
  constructor(
    private readonly coincidences: CoincidenceStore,
    private readonly marks: MarkStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  /** Only someone who is in «Cerca» right now (FR-002). */
  async mark(userId: string, id: string): Promise<'marked' | 'off' | 'too many' | 'gone'> {
    const person = await this.nearby(userId, id);
    return person ? this.marks.mark(userId, person, this.clock()) : 'gone';
  }

  async unmark(userId: string, id: string): Promise<boolean> {
    const person = await this.nearby(userId, id);
    if (person) await this.marks.unmark(userId, person);
    return person !== null;
  }

  /** Also those who no longer fit: leaving them out would tell that they now look for someone else. */
  async list(userId: string): Promise<MarkCard[]> {
    const now = this.clock();
    const { people } = await this.cards.page(
      userId,
      () => this.marks.list(userId, now),
      keepInTouch,
      ({ expiresAt }) => ({ expiresAt }),
    );
    return people.map(({ id, ticket, name, expiresAt }) => ({ id, ticket, name, expiresAt }));
  }

  remove(userId: string, id: string): Promise<void> {
    return this.marks.remove(userId, id);
  }

  private async nearby(userId: string, id: string): Promise<string | null> {
    const met = await this.coincidences.find(userId, id, this.clock());
    if (!met || met.dismissed || met.mutual) return null;
    return (await this.cards.isAllowed(userId, met.person, canMeet)) ? met.person : null;
  }
}
