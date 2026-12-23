import { canMeet } from '../domain/can-meet';
import type { Cards } from './cards';
import type { CoincidenceStore, LookStore, Met, VisibilityStore } from './ports';

const DAY_MS = 24 * 60 * 60_000;

/** «Cerca»: with whom one has met in the last 24 hours, checked again each time (FR-006, FR-014). */
export class SeeNearby {
  constructor(
    private readonly coincidences: CoincidenceStore,
    private readonly looks: LookStore,
    private readonly cards: Cards,
    private readonly visible: VisibilityStore,
    private readonly clock: () => Date,
  ) {}

  list(userId: string, after?: string) {
    const now = this.clock();
    return this.cards.page(
      userId,
      (limit, from) => this.coincidences.list(userId, now, limit, from),
      canMeet,
      ({ looked, marked }) => ({ looked, marked }),
      after,
    );
  }

  /** Null for whoever could not be in the list, without saying why. */
  async photo(userId: string, id: string): Promise<Buffer | null> {
    const met = await this.coincidences.find(userId, id, this.clock());
    if (!met || met.dismissed || !(await this.isAllowed(userId, met))) return null;
    return this.cards.photo(met.person);
  }

  /** «Quitar»: only for who asks, and until they meet again a day later. */
  async dismiss(userId: string, id: string): Promise<boolean> {
    const now = this.clock();
    const met = await this.coincidences.find(userId, id, now);
    if (!met || !(await this.isAllowed(userId, met))) return false;
    if (!met.dismissed) {
      await this.coincidences.dismiss(userId, met.person, new Date(now.getTime() + DAY_MS));
      await this.looks.dismissed(userId, met.person, now);
    }
    return true;
  }

  async undoDismissal(userId: string, id: string): Promise<boolean> {
    const met = await this.coincidences.find(userId, id, this.clock());
    if (!met || !(await this.isAllowed(userId, met))) return false;
    await this.coincidences.undoDismissal(userId, met.person);
    await this.looks.undoDismissed(userId, met.person);
    return true;
  }

  /** «Desaparecer de Cerca»: hidden first, so that no new one appears meanwhile. */
  async disappear(userId: string): Promise<void> {
    await this.visible.hide(userId);
    await this.coincidences.forget(userId);
    await this.looks.withdraw(userId);
  }

  private async isAllowed(userId: string, met: Met): Promise<boolean> {
    return !met.mutual && this.cards.isAllowed(userId, met.person, canMeet);
  }
}
