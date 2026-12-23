import { parseStart, type Visibility } from '../domain/visibility';
import type { People, VisibilityStore } from './ports';

/** What is kept about someone who came back with the same address (spec 003, research D10). */
type Recovers = { execute(userId: string): Promise<void> };

export type StartResult =
  { started: Visibility } | { refused: 'INVALID_MINUTES' | 'INCOMPLETE' | 'UNDER_REVIEW' };

/** Nobody is visible without choosing it each time, and only for a while (FR-001, FR-002). */
export class BeVisible {
  constructor(
    private readonly store: VisibilityStore,
    private readonly people: People,
    private readonly recover: Recovers,
    private readonly clock: () => Date,
    private readonly newId: () => string,
  ) {}

  async start(userId: string, body: unknown): Promise<StartResult> {
    const minutes = parseStart(body);
    if (!minutes) return { refused: 'INVALID_MINUTES' };
    await this.recover.execute(userId);
    // Afterwards: what comes back with the address can keep them out of sight (spec 007).
    const [person] = await this.people.read([userId]);
    if (person?.restricted) return { refused: 'UNDER_REVIEW' };
    if (!person?.complete) return { refused: 'INCOMPLETE' };
    const until = new Date(this.clock().getTime() + minutes * 60_000);
    const started = { id: this.newId(), until };
    await this.store.start(userId, started);
    return { started };
  }

  read(userId: string): Promise<Visibility | null> {
    return this.store.read(userId);
  }

  hide(userId: string): Promise<void> {
    return this.store.hide(userId);
  }
}
