import { newTicket, personIn, type Somebody } from '../domain/ticket';
import type { SafetyStore, TicketCipher } from './ports';

/** Gives and reads the tickets of the cards. */
export class Tickets {
  constructor(
    private readonly store: SafetyStore,
    private readonly cipher: TicketCipher,
  ) {}

  /** By person. */
  async give(viewer: string, ids: string[], now: Date): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const people = await this.store.identify(ids);
    return new Map(people.map((person) => [person.id, this.about(viewer, person, now)]));
  }

  /** About someone whose account may no longer exist. */
  about(viewer: string, person: Somebody, now: Date): string {
    return this.cipher.seal(newTicket(viewer, person, now));
  }

  read(viewer: string, sealed: string, now: Date): Somebody | null {
    const ticket = this.cipher.open(sealed);
    return ticket && personIn(ticket, viewer, now);
  }
}
