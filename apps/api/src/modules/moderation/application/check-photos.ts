import { type PhotoVerdict, verdictOf } from '../domain/photo-verdict';
import type { CandidatePhotos, PhotoChecker } from './ports';

type Images = { get(key: string): Promise<Buffer | null>; delete(key: string): Promise<void> };

/**
 * Checks the photos that are waiting, one at a time, and publishes those that are clearly right (FR-012). What is
 * waiting is in the database: after a restart it goes on where it was.
 */
export class CheckPhotos {
  constructor(
    private readonly candidates: CandidatePhotos,
    private readonly checker: PhotoChecker,
    private readonly images: Images,
    private readonly clock: () => Date,
  ) {}

  /** How many could not be checked: they wait for the next round, and do not hold up the others. */
  async execute(): Promise<number> {
    let failures = 0;
    for (const { id, key } of await this.candidates.unchecked()) {
      try {
        const jpeg = await this.images.get(key);
        // It is no longer in the store: the person is asked for another.
        const verdict: PhotoVerdict = jpeg
          ? verdictOf(await this.checker.check(jpeg))
          : { result: 'rejected', reason: 'no_face' };
        await this.settle(id, verdict);
      } catch {
        failures += 1;
      }
    }
    return failures;
  }

  private async settle(id: string, verdict: PhotoVerdict): Promise<void> {
    const replaced = await this.candidates.settle(id, verdict, this.clock());
    // The previous one goes at once; if the store does not answer, it is queued for the daily cleanup.
    if (replaced) await this.images.delete(replaced).catch(() => undefined);
  }
}
