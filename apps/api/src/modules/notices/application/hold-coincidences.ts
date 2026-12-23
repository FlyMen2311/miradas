import { Unavailable, type VisibilityStore } from '../../encounters/application/ports';
import { COINCIDENCE } from '../domain/coincidence-notice';
import type { NoticeStore } from './ports';

/** Every minute: whoever is still together hears of it 15 minutes after being apart (FR-003, research D5). */
export class HoldCoincidences {
  constructor(
    private readonly notices: NoticeStore,
    private readonly visible: VisibilityStore,
    private readonly clock: () => Date,
  ) {}

  async execute(): Promise<void> {
    const now = this.clock();
    const waiting = await this.notices.coincidences(now);
    const together = await this.together(waiting.map(({ pair }) => pair));
    await this.notices.hold(
      waiting.filter((_, at) => together[at]).map(({ id }) => id),
      new Date(now.getTime() + COINCIDENCE.apartMs),
    );
  }

  /** Without knowing, all of them: being told beside the other person is worse than being told late. */
  private async together(pairs: [string, string][]): Promise<boolean[]> {
    try {
      return await this.visible.togetherNow(pairs);
    } catch (error) {
      if (error instanceof Unavailable) return pairs.map(() => true);
      throw error;
    }
  }
}
