import { canMeet, keepInTouch } from '../domain/can-meet';
import { allowance } from '../domain/look';
import type { Card, Cards, Page } from './cards';
import type { LookStore, Mutual } from './ports';

export type Looks = {
  received: number;
  mutual: number;
  unreadChats: number;
  left: number;
  nextAt?: Date;
};
export type MutualCard = Card & { new: boolean; again: boolean };

/** More than this many are not counted: the menu only says that there are. */
const COUNTED = 100;

/** «Miradas»: received, sent and mutual, each checked again whenever it is shown (FR-010). */
export class SeeLooks {
  constructor(
    private readonly looks: LookStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  async summary(userId: string): Promise<Looks> {
    const now = this.clock();
    const [received, mutual, unread, spent] = await Promise.all([
      this.looks.received(userId, now, COUNTED),
      this.looks.mutual(userId, COUNTED),
      this.looks.unread(userId, COUNTED),
      this.looks.spent(userId, now),
    ]);
    const unseen = mutual.filter((pair) => pair.new);
    const [toAnswer, toOpen, toRead] = await Promise.all([
      this.cards.allowed(userId, received, canMeet),
      this.cards.allowed(userId, unseen, keepInTouch),
      this.cards.allowed(userId, unread, keepInTouch),
    ]);
    return {
      received: toAnswer.length,
      mutual: toOpen.length,
      unreadChats: toRead.length,
      ...allowance(spent, now),
    };
  }

  received(userId: string, after?: string): Promise<Page<Card>> {
    const now = this.clock();
    return this.cards.page(
      userId,
      (limit, from) => this.looks.received(userId, now, limit, from),
      canMeet,
      nothingElse,
      after,
    );
  }

  sent(userId: string, after?: string): Promise<Page<Card>> {
    const now = this.clock();
    return this.cards.page(
      userId,
      (limit, from) => this.looks.sent(userId, now, limit, from),
      canMeet,
      nothingElse,
      after,
    );
  }

  mutual(userId: string, after?: string): Promise<Page<MutualCard>> {
    return this.cards.page(
      userId,
      (limit, from) => this.looks.mutual(userId, limit, from),
      keepInTouch,
      pairState,
      after,
    );
  }

  /** Null for whoever could not be in that list, without saying why. */
  async photo(
    userId: string,
    list: 'received' | 'sent' | 'mutual',
    id: string,
  ): Promise<Buffer | null> {
    const now = this.clock();
    const found = await {
      received: () => this.looks.findReceived(userId, id, now),
      sent: () => this.looks.findSent(userId, id, now),
      mutual: () => this.looks.findMutual(userId, id),
    }[list]();
    const rule = list === 'mutual' ? keepInTouch : canMeet;
    if (!found || !(await this.cards.isAllowed(userId, found.person, rule))) return null;
    return this.cards.photo(found.person);
  }

  async see(userId: string, id: string): Promise<boolean> {
    const found = await this.looks.findMutual(userId, id);
    if (!found || !(await this.cards.isAllowed(userId, found.person, keepInTouch))) return false;
    await this.looks.see(userId, id);
    return true;
  }
}

const nothingElse = () => ({});
export const pairState = (pair: Mutual) => ({ new: pair.new, again: pair.again });
