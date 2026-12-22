/** Somebody, and the fingerprint of their address, which outlives the account. */
export type Somebody = { id: string; hash: string };

export type Ticket = { viewer: string; person: Somebody; expiresAt: number };

/** An hour longer than anyone is shown, so that a card on the screen can always be reported. */
const HOURS = 25;

/**
 * Comes with each card and lets who received it block or report that person, even if they have disappeared since
 * (research D9).
 */
export const newTicket = (viewer: string, person: Somebody, now: Date): Ticket => ({
  viewer,
  person,
  expiresAt: now.getTime() + HOURS * 60 * 60_000,
});

export function personIn(ticket: Ticket, viewer: string, now: Date): Somebody | null {
  return ticket.viewer === viewer && now.getTime() < ticket.expiresAt ? ticket.person : null;
}
