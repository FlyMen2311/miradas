import type { PhotoStore } from '../../profile/application/photo-ports';
import type { Tickets } from '../../safety/application/tickets';
import { canMeet, type Person, yearsOld } from '../domain/can-meet';
import type { CoincidenceStore, Met, People, VisibilityStore } from './ports';

/** All that is said of the other person (FR-006): not where, nor when, nor whether they are still there. */
export type Card = { id: string; ticket: string; name: string; age: number };

const PAGE = 20;
const READ = 50;
const DAY_MS = 24 * 60 * 60_000;

/** «Cerca»: with whom one has met in the last 24 hours, checked again each time (FR-006, FR-014). */
export class SeeNearby {
  constructor(
    private readonly coincidences: CoincidenceStore,
    private readonly people: People,
    private readonly photos: PhotoStore,
    private readonly tickets: Tickets,
    private readonly visible: VisibilityStore,
    private readonly clock: () => Date,
  ) {}

  async list(userId: string, after?: string): Promise<{ people: Card[]; next?: string }> {
    const now = this.clock();
    const shown: { id: string; person: Person }[] = [];
    let from = after;
    // Those who no longer fit are left out here, so a page may take several readings to fill. One more says if it goes on.
    while (shown.length <= PAGE) {
      const met = await this.coincidences.list(userId, now, READ, from);
      shown.push(...(await this.allowed(userId, met, now)));
      if (met.length < READ) break;
      from = met.at(-1)?.id;
    }
    const page = shown.slice(0, PAGE);
    const tickets = await this.tickets.give(
      userId,
      page.map(({ person }) => person.id),
      now,
    );
    const people = page.flatMap(({ id, person }) => {
      const ticket = tickets.get(person.id);
      // Deleted while this was being read.
      if (!ticket || !person.name || !person.birthDate) return [];
      return [{ id, ticket, name: person.name, age: yearsOld(person.birthDate, now) }];
    });
    const last = page.at(-1);
    return shown.length > PAGE && last ? { people, next: last.id } : { people };
  }

  /** Null for whoever could not be in the list, without saying why. */
  async photo(userId: string, id: string): Promise<Buffer | null> {
    const met = await this.coincidences.find(userId, id, this.clock());
    if (!met || met.dismissed || !(await this.isAllowed(userId, met))) return null;
    const key = await this.people.photoKey(met.person);
    return key ? this.photos.get(key) : null;
  }

  /** «Quitar»: only for who asks, and until they meet again a day later. */
  async dismiss(userId: string, id: string): Promise<boolean> {
    const now = this.clock();
    const met = await this.coincidences.find(userId, id, now);
    if (!met || !(await this.isAllowed(userId, met))) return false;
    if (!met.dismissed) {
      await this.coincidences.dismiss(userId, met.person, new Date(now.getTime() + DAY_MS));
    }
    return true;
  }

  async undoDismissal(userId: string, id: string): Promise<boolean> {
    const met = await this.coincidences.find(userId, id, this.clock());
    if (!met || !(await this.isAllowed(userId, met))) return false;
    await this.coincidences.undoDismissal(userId, met.person);
    return true;
  }

  /** «Desaparecer de Cerca»: hidden first, so that no new one appears meanwhile. */
  async disappear(userId: string): Promise<void> {
    await this.visible.hide(userId);
    await this.coincidences.forget(userId);
  }

  private async isAllowed(userId: string, met: Met): Promise<boolean> {
    return (await this.allowed(userId, [met], this.clock())).length > 0;
  }

  private async allowed(userId: string, met: Met[], now: Date) {
    if (met.length === 0) return [];
    const others = met.map(({ person }) => person);
    const [read, blocked] = await Promise.all([
      this.people.read([userId, ...others]),
      this.people.blockedWith(userId, others),
    ]);
    const byId = new Map(read.map((person) => [person.id, person]));
    const self = byId.get(userId);
    return met.flatMap(({ id, person: other }) => {
      const person = byId.get(other);
      if (!self || !person || !canMeet(self, person, blocked.has(other), now)) return [];
      return [{ id, person }];
    });
  }
}
