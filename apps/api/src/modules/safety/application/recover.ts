import type { SafetyStore } from './ports';

/**
 * Someone who was blocked or reported, deleted the account and came back with the same address is still blocked and
 * reported (FR-015, research D10). Done before they can meet anyone.
 */
export class Recover {
  constructor(
    private readonly store: SafetyStore,
    private readonly clock: () => Date,
  ) {}

  execute(userId: string): Promise<void> {
    return this.store.recover(userId, this.clock());
  }
}
