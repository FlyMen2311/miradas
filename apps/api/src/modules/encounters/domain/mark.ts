import { LOOK } from './look';
import { TOGETHER } from './position';

const DAY = 24 * 60 * 60_000;

export const MARK = {
  /** In force at once, for each person. */
  most: 20,
  lastsMs: 90 * DAY,
  /** They are told by then even if they are still together. */
  toldByMs: DAY,
} as const;

export function markEnds(now: Date): Date {
  return new Date(now.getTime() + MARK.lastsMs);
}

/**
 * Two who complete a while together now have met again if the last time was before this (research D2). Together, it is
 * noted every five minutes or so; apart for a quarter of an hour and together again for five, it has been twenty.
 */
export function lastTogetherBefore(now: Date): Date {
  return new Date(now.getTime() - LOOK.apartMs - TOGETHER.stayMs);
}

/** They are together now, so the 15 minutes start again. */
export function heldApart(latestAt: Date, now: Date): Date {
  return new Date(Math.min(now.getTime() + LOOK.apartMs, latestAt.getTime()));
}
