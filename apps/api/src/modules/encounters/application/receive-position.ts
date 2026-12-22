import { parsePosition } from '../domain/visibility';
import type { VisibilityStore } from './ports';

export type PositionResult = 'received' | 'INVALID_POSITION' | 'NOT_VISIBLE' | 'TOO_SOON';

export class ReceivePosition {
  constructor(
    private readonly store: VisibilityStore,
    private readonly clock: () => Date,
  ) {}

  async execute(userId: string, body: unknown): Promise<PositionResult> {
    const position = parsePosition(body);
    if (!position) return 'INVALID_POSITION';
    const placed = await this.store.place(userId, position, this.clock());
    if (placed === 'ended') return 'NOT_VISIBLE';
    if (placed === 'too soon') return 'TOO_SOON';
    return 'received';
  }
}
