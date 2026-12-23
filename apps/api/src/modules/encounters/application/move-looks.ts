import { canMeet } from '../domain/can-meet';
import { heldUntil } from '../domain/look';
import type { Cards } from './cards';
import { type LookStore, Unavailable, type VisibilityStore } from './ports';

/**
 * What happens to looks without anyone touching anything, every minute: those of who are still together wait longer
 * (FR-003), and two that have crossed become a mutual one (FR-008).
 */
export class MoveLooks {
  constructor(
    private readonly looks: LookStore,
    private readonly visible: VisibilityStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  async execute(): Promise<void> {
    await this.hold();
    await this.meetCrossed();
  }

  private async hold(): Promise<void> {
    const now = this.clock();
    const waiting = await this.looks.waiting(now);
    const together = await this.together(
      waiting.map(({ sender, recipient }) => [sender, recipient]),
    );
    await this.looks.hold(
      waiting
        .filter((_, at) => together[at])
        .map(({ id, sentAt }) => ({ id, until: heldUntil(sentAt, now) })),
      now,
    );
  }

  /** Without knowing, all of them: arriving in front of the other person is worse than arriving late. */
  private async together(pairs: [string, string][]): Promise<boolean[]> {
    try {
      return await this.visible.togetherNow(pairs);
    } catch (error) {
      if (error instanceof Unavailable) return pairs.map(() => true);
      throw error;
    }
  }

  private async meetCrossed(): Promise<void> {
    const now = this.clock();
    for (const pair of await this.looks.crossed(now)) {
      const [a, b] = pair;
      if (await this.cards.isAllowed(a, b, canMeet)) await this.looks.meet(pair, now);
    }
  }
}
