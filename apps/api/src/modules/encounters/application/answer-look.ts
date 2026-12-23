import { canMeet, keepInTouch } from '../domain/can-meet';
import type { Cards } from './cards';
import type { LookStore, Seen } from './ports';
import { type MutualCard, pairState } from './see-looks';

const DAY_MS = 24 * 60 * 60_000;

/** Accepting a look or letting it pass. What ended, was blocked or never was gets the same answer. */
export class AnswerLook {
  constructor(
    private readonly looks: LookStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  async accept(userId: string, id: string): Promise<MutualCard | null> {
    const now = this.clock();
    const pending = await this.looks.findReceived(userId, id, now);
    // One that is no longer pending may have been accepted already: the store knows, and it is still checked below.
    if (pending && !(await this.cards.isAllowed(userId, pending.person, canMeet))) return null;
    const pair = await this.looks.accept(userId, id, now);
    return pair && this.cards.card(userId, pair, keepInTouch, pairState);
  }

  /** Nobody is told. It also takes the person out of «Cerca», as «Quitar». */
  async pass(userId: string, id: string): Promise<boolean> {
    const now = this.clock();
    const look = await this.answerable(userId, id, now);
    if (!look) return false;
    await this.looks.pass(userId, look, new Date(now.getTime() + DAY_MS), now);
    return true;
  }

  async undoPass(userId: string, id: string): Promise<boolean> {
    const now = this.clock();
    const look = await this.answerable(userId, id, now);
    if (!look) return false;
    await this.looks.undoPass(userId, look, now);
    return true;
  }

  private async answerable(userId: string, id: string, now: Date): Promise<Seen | null> {
    const look = await this.looks.findReceived(userId, id, now, true);
    return look && (await this.cards.isAllowed(userId, look.person, canMeet)) ? look : null;
  }
}
