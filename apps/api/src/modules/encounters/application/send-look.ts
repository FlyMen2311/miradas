import { canMeet } from '../domain/can-meet';
import { whenOf } from '../domain/look';
import type { Cards } from './cards';
import type { CoincidenceStore, LookStore } from './ports';

/** «Mirar»: only at someone who is in «Cerca» right now (FR-001). Its answer says nothing of the other person. */
export class SendLook {
  constructor(
    private readonly coincidences: CoincidenceStore,
    private readonly looks: LookStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  async execute(
    userId: string,
    id: string,
    body: unknown,
  ): Promise<'sent' | 'none left' | 'gone' | 'invalid'> {
    const when = whenOf(body);
    if (!when) return 'invalid';
    const now = this.clock();
    const met = await this.coincidences.find(userId, id, now);
    if (!met || met.dismissed || met.mutual) return 'gone';
    if (!(await this.cards.isAllowed(userId, met.person, canMeet))) return 'gone';
    return this.looks.send(userId, met, when, now);
  }
}
