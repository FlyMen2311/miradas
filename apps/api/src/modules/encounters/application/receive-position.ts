import { canMeet } from '../domain/can-meet';
import { judge } from '../domain/position';
import { parsePosition } from '../domain/visibility';
import type { CoincidenceStore, People, VisibilityStore } from './ports';

export type PositionResult = 'received' | 'INVALID_POSITION' | 'NOT_VISIBLE' | 'TOO_SOON';

const LASTS_MS = 24 * 60 * 60_000;

/** Takes where a phone is and notes with whom its owner has spent a while (FR-004, FR-005, FR-009). */
export class ReceivePosition {
  constructor(
    private readonly store: VisibilityStore,
    private readonly people: People,
    private readonly coincidences: CoincidenceStore,
    private readonly clock: () => Date,
  ) {}

  async execute(userId: string, body: unknown): Promise<PositionResult> {
    const position = parsePosition(body);
    if (!position) return 'INVALID_POSITION';
    const now = this.clock();
    const arrived = await this.store.arrive(userId, position.visibilityId, now);
    if (arrived === 'ended') return 'NOT_VISIBLE';
    if (arrived === 'too soon') return 'TOO_SOON';
    // The phone is not told what was made of it: whoever makes positions up would learn how.
    const verdict = judge(arrived.last, position, now);
    const others = await this.store.place(userId, position, verdict, now);
    if (others.length > 0) await this.meet(userId, others, now);
    return 'received';
  }

  private async meet(userId: string, others: string[], now: Date): Promise<void> {
    const [people, blocked, apart] = await Promise.all([
      this.people.read([userId, ...others]),
      this.people.blockedWith(userId, others),
      this.people.apartFrom(userId, others, now),
    ]);
    const self = people.find(({ id }) => id === userId);
    if (!self) return;
    const met = people
      .filter((other) =>
        canMeet(self, other, { blocked: blocked.has(other.id), apart: apart.has(other.id) }, now),
      )
      .map(({ id }) => id);
    if (met.length === 0) return;
    await this.coincidences.renew(userId, met, new Date(now.getTime() + LASTS_MS), (ids) =>
      this.store.visibleAmong(ids),
    );
  }
}
