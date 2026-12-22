import type { PhotoStore } from '../../profile/application/photo-ports';
import { limits, removalDate } from '../domain/retention';
import type { ApplePermission } from './apple-permission';
import type { AccountMailer, AccountStore } from './ports';

/** What is not kept for ever, removed once a day (research D9). Running it again does no harm. */
export class Cleanup {
  constructor(
    private readonly accounts: AccountStore,
    private readonly photos: PhotoStore,
    private readonly mailer: AccountMailer,
    private readonly apple: ApplePermission,
  ) {}

  /** Returns the steps that failed, in part or whole: the others are done, and those are tried again the next day. */
  async run(now: Date): Promise<string[]> {
    const { accounts } = this;
    const limit = limits(now);
    const steps: [string, () => Promise<unknown>][] = [
      ['unfinished', () => accounts.removeUnfinished(limit.unfinishedSince)],
      ['inactive', () => accounts.removeInactive(limit.removeSeenBefore, limit.removeWarnedBefore)],
      ['warnings', () => this.warn(limit.warnSeenBefore, now)],
      ['blocks', () => accounts.forgetBlocks(now)],
      ['codes', () => accounts.forgetCodes(now)],
      ['counters', () => accounts.forgetCounters(limit.countersBefore)],
      ['revocations', () => this.apple.giveBackAll()],
      ['objects', () => this.removeObjects(limit.objectsNotedBefore)],
    ];
    const failed: string[] = [];
    await accounts.alone(async () => {
      for (const [name, step] of steps) {
        try {
          await step();
        } catch {
          failed.push(name);
        }
      }
    });
    return failed;
  }

  /** Noted only once sent: nobody is removed without having been warned. */
  private async warn(seenBefore: Date, now: Date): Promise<void> {
    await each(await this.accounts.toWarn(seenBefore), async ({ userId, email }) => {
      await this.mailer.sendInactivityWarning(email, removalDate(now));
      await this.accounts.markWarned(userId, now);
    });
  }

  private async removeObjects(notedBefore: Date): Promise<void> {
    await each(await this.accounts.queuedObjects(notedBefore), async (key) => {
      await this.photos.delete(key);
      await this.accounts.unqueueObject(key);
    });
  }
}

/** Does it for every one, and fails at the end if any did: one bad address does not leave out the rest. */
async function each<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  let failures = 0;
  for (const item of items) {
    try {
      await work(item);
    } catch {
      failures += 1;
    }
  }
  if (failures > 0) throw new Error(`${failures} of ${items.length} failed`);
}
