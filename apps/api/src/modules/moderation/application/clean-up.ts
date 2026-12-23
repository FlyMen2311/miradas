import type { Leftovers } from './ports';

const DAYS = 14;

/** What time ends by itself (data-model.md). */
export class CleanUp {
  constructor(
    private readonly leftovers: Leftovers,
    private readonly clock: () => Date,
  ) {}

  async execute(): Promise<void> {
    const now = this.clock();
    await this.leftovers.removeUnproved(now);
    await this.leftovers.askAgain(now, new Date(now.getTime() + DAYS * 86_400_000));
    await this.leftovers.forget(now);
  }
}
