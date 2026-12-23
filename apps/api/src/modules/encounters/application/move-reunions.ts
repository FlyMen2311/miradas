import { canMeet } from '../domain/can-meet';
import { heldApart } from '../domain/mark';
import type { Cards } from './cards';
import { type MarkStore, Unavailable, type VisibilityStore } from './ports';

/**
 * Every minute, those who had marked each other and have met again: while they are still together they wait, and once
 * apart both are told at the same time (spec 006, FR-006).
 */
export class MoveReunions {
  constructor(
    private readonly marks: MarkStore,
    private readonly visible: VisibilityStore,
    private readonly cards: Cards,
    private readonly clock: () => Date,
  ) {}

  async execute(): Promise<void> {
    const now = this.clock();
    const waiting = await this.marks.waiting(now);
    const together = await this.together(waiting.map(({ pair }) => pair));
    await this.marks.hold(
      waiting
        .filter((_, at) => together[at])
        .map(({ pair, latestAt }) => ({ pair, until: heldApart(latestAt, now) })),
      now,
    );
    for (const pair of await this.marks.due(now)) {
      // Whoever no longer fits is not told, and keeps the marks for another time.
      if (await this.cards.isAllowed(pair[0], pair[1], canMeet)) await this.marks.tell(pair, now);
      else await this.marks.drop(pair);
    }
  }

  /** Without knowing, all of them: being told in front of the other person is worse than being told late. */
  private async together(pairs: [string, string][]): Promise<boolean[]> {
    try {
      return await this.visible.togetherNow(pairs);
    } catch (error) {
      if (error instanceof Unavailable) return pairs.map(() => true);
      throw error;
    }
  }
}
