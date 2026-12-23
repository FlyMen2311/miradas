import type { PhotoStore } from '../../profile/application/photo-ports';
import type { Tickets } from '../../safety/application/tickets';
import { type Between, type Person, yearsOld } from '../domain/can-meet';
import type { People, Seen } from './ports';

/** All that is said of another person: not where, nor when, nor whether they are still there. */
export type Card = { id: string; ticket: string; name: string; age: number };
export type Page<T> = { people: T[]; next?: string };

/** One of the rules of `domain/can-meet.ts`. */
export type Rule = (a: Person, b: Person, between: Between, now: Date) => boolean;

/** Where a list goes on. By identifier, unless the row says otherwise. */
const placeOf = (row?: Seen & { place?: string }) => row?.place ?? row?.id;

const PAGE = 20;
const READ = 50;

/** Shows people to someone, checking each time that they still may be shown. */
export class Cards {
  constructor(
    private readonly people: People,
    private readonly photos: PhotoStore,
    private readonly tickets: Tickets,
    private readonly clock: () => Date,
  ) {}

  /** `more` adds what this list says besides. */
  async page<T extends Seen, M extends object>(
    userId: string,
    read: (limit: number, after?: string) => Promise<T[]>,
    rule: Rule,
    more: (row: T) => M,
    after?: string,
  ): Promise<Page<Card & M>> {
    const shown: { row: T; who: Person }[] = [];
    let from = after;
    // Those who no longer fit are left out here, so a page may take several readings to fill. One more says if it goes on.
    while (shown.length <= PAGE) {
      const rows = await read(READ, from);
      shown.push(...(await this.allowed(userId, rows, rule)));
      if (rows.length < READ) break;
      from = placeOf(rows.at(-1));
    }
    const page = shown.slice(0, PAGE);
    const people = await this.tell(userId, page, more);
    const last = page.at(-1);
    return shown.length > PAGE && last ? { people, next: placeOf(last.row) } : { people };
  }

  async card<T extends Seen, M extends object>(
    userId: string,
    row: T,
    rule: Rule,
    more: (row: T) => M,
  ): Promise<(Card & M) | null> {
    const shown = await this.allowed(userId, [row], rule);
    return (await this.tell(userId, shown, more))[0] ?? null;
  }

  async isAllowed(userId: string, person: string, rule: Rule): Promise<boolean> {
    return (await this.allowed(userId, [{ id: '', person }], rule)).length > 0;
  }

  async allowed<T extends Seen>(
    userId: string,
    rows: T[],
    rule: Rule,
  ): Promise<{ row: T; who: Person }[]> {
    if (rows.length === 0) return [];
    const now = this.clock();
    const others = rows.map(({ person }) => person);
    const [read, blocked, apart] = await Promise.all([
      this.people.read([userId, ...others]),
      this.people.blockedWith(userId, others),
      this.people.apartFrom(userId, others, now),
    ]);
    const byId = new Map(read.map((person) => [person.id, person]));
    const self = byId.get(userId);
    return rows.flatMap((row) => {
      const who = byId.get(row.person);
      const between = { blocked: blocked.has(row.person), apart: apart.has(row.person) };
      if (!self || !who || !rule(self, who, between, now)) return [];
      return [{ row, who }];
    });
  }

  /** Of someone already checked. */
  async photo(person: string): Promise<Buffer | null> {
    const key = await this.people.photoKey(person);
    return key ? this.photos.get(key) : null;
  }

  private async tell<T extends Seen, M extends object>(
    userId: string,
    shown: { row: T; who: Person }[],
    more: (row: T) => M,
  ): Promise<(Card & M)[]> {
    const now = this.clock();
    const ids = shown.map(({ who }) => who.id);
    const tickets = await this.tickets.give(userId, ids, now);
    return shown.flatMap(({ row, who }) => {
      const ticket = tickets.get(who.id);
      // Deleted while this was being read.
      if (!ticket || !who.name || !who.birthDate) return [];
      return [
        { id: row.id, ticket, name: who.name, age: yearsOld(who.birthDate, now), ...more(row) },
      ];
    });
  }
}
