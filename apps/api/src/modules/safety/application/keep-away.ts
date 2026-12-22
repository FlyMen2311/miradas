import { parseBlock, parseReport } from '../domain/report';
import type { SafetyStore } from './ports';
import type { Tickets } from './tickets';

export type KeepAwayResult = 'done' | 'INVALID' | 'NOT_FOUND';

/** Blocking and reporting (FR-013). The other person is never told. */
export class KeepAway {
  constructor(
    private readonly store: SafetyStore,
    private readonly tickets: Tickets,
    private readonly clock: () => Date,
  ) {}

  async block(userId: string, body: unknown): Promise<KeepAwayResult> {
    const ticket = parseBlock(body);
    if (!ticket) return 'INVALID';
    const now = this.clock();
    const person = this.tickets.read(userId, ticket, now);
    if (!person) return 'NOT_FOUND';
    await this.store.block(userId, person, now);
    return 'done';
  }

  async report(userId: string, body: unknown): Promise<KeepAwayResult> {
    const report = parseReport(body);
    if (!report) return 'INVALID';
    const now = this.clock();
    const person = this.tickets.read(userId, report.ticket, now);
    if (!person) return 'NOT_FOUND';
    await this.store.report(userId, person, report, now);
    return 'done';
  }
}
