import type { Restricted } from './ports';

type Hides = { hide(userId: string): Promise<void> };
type Cuts = { cut(person: string): void };

/**
 * What a new restriction has to end outside the database: where the person is, and their open connection (FR-006).
 * Whatever wrote it, a report or a decision; every request is refused from the first moment in any case.
 */
export class Enforce {
  constructor(
    private readonly restricted: Restricted,
    private readonly visible: Hides,
    private readonly live: Cuts,
  ) {}

  async execute(): Promise<void> {
    await this.restricted.end();
    for (const { person, kind } of await this.restricted.recent()) {
      if (kind === 'suspended') this.live.cut(person);
      await this.visible.hide(person);
    }
  }
}
