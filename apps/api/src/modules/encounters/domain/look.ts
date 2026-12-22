const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const LOOK = {
  /** In 24 hours. */
  perDay: 5,
  /** How long they have to be apart before «Cuando nos separemos» arrives. */
  apartMs: 15 * MINUTE,
  /** It arrives by then even if they are still together. */
  arrivesByMs: DAY,
  /** To answer, since it arrives. */
  answerMs: 3 * DAY,
  /** How long the sender sees it, since it was sent: always the same, so that it says nothing of the other. */
  sentMs: 4 * DAY,
  /** Before the same person can be looked at again, since it was sent. */
  againMs: 30 * DAY,
} as const;

export type When = 'now' | 'apart';

/** Null unless that is all the body says: a look carries nothing written. */
export function whenOf(body: unknown): When | null {
  if (typeof body !== 'object' || body === null || Object.keys(body).length !== 1) return null;
  const { when } = body as { when?: unknown };
  return when === 'now' || when === 'apart' ? when : null;
}

export function arrival(when: When, sentAt: Date): Date {
  return when === 'now' ? sentAt : heldUntil(sentAt, sentAt);
}

/** They are together now, so the 15 minutes start again. */
export function heldUntil(sentAt: Date, now: Date): Date {
  return new Date(Math.min(now.getTime() + LOOK.apartMs, sentAt.getTime() + LOOK.arrivesByMs));
}

/** From when each one was spent. */
export function allowance(spent: Date[], now: Date): { left: number; nextAt?: Date } {
  const counting = spent
    .map((at) => at.getTime() + DAY)
    .filter((back) => back > now.getTime())
    .sort((a, b) => a - b);
  const left = Math.max(0, LOOK.perDay - counting.length);
  const next = counting[counting.length - LOOK.perDay];
  return left === 0 && next !== undefined ? { left, nextAt: new Date(next) } : { left };
}
