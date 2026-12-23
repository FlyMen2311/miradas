import { type Kind, pushOf } from '../domain/notice';
import type { NoticeStore, Phones, Senders } from './ports';

/** What someone sees in the app is no longer announced, and goes away from their other phones (research D7). */
export class SeenNotices {
  constructor(
    private readonly notices: NoticeStore,
    private readonly phones: Phones,
    private readonly senders: Senders,
    private readonly clock: () => Date,
    private readonly failed: () => void,
  ) {}

  /** Never fails, nor waits for Google or Apple: it is not the problem of whoever is reading. */
  async execute(person: string, kinds: Kind[], abouts: string[]): Promise<void> {
    try {
      const told = await this.notices.seen(person, kinds, abouts);
      if (told.length === 0) return;
      const tags = new Set(told.map((notice) => pushOf(notice).tag));
      this.withdraw(person, tags).catch(this.failed);
    } catch {
      this.failed();
    }
  }

  private async withdraw(person: string, tags: Set<string>): Promise<void> {
    const phones = await this.phones.of(person, this.clock());
    // With a single one, it is the one in their hand, and the app has already done it.
    if (phones.length < 2) return;
    await Promise.all(
      phones.flatMap(({ platform, token }) =>
        [...tags].map((tag) => this.senders[platform]?.withdraw(token, tag)),
      ),
    );
  }
}
