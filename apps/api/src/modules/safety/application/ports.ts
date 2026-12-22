import type { Report } from '../domain/report';
import type { Somebody, Ticket } from '../domain/ticket';

export const TICKET_CIPHER = Symbol('TicketCipher');

export interface TicketCipher {
  seal(ticket: Ticket): string;
  /** Null if it was not sealed here or was changed. */
  open(sealed: string): Ticket | null;
}

export const SAFETY_STORE = Symbol('SafetyStore');

export interface SafetyStore {
  /** With the fingerprints of their addresses; those whose account is gone are left out. */
  identify(ids: string[]): Promise<Somebody[]>;
  /** Once for each pair. If the account is already gone, for a year (FR-015). */
  block(blocker: string, person: Somebody, now: Date): Promise<void>;
  /** The report and the block, or neither. */
  report(
    reporter: string,
    person: Somebody,
    what: Pick<Report, 'reason' | 'text'>,
    now: Date,
  ): Promise<void>;
  /** Ties what is kept about that person's address to their account again. */
  recover(userId: string, now: Date): Promise<void>;
  forgetExpired(now: Date): Promise<void>;
}
