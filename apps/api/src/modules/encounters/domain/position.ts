import type { Position } from './visibility';

/** Every number about being in the same place, to be adjusted with real tests (research D6). */
export const TOGETHER = {
  /** Metres. */
  radius: 50,
  /** Metres: less precise than this, a position says little. */
  accuracy: 65,
  /** Metres per second: faster than any train. */
  speed: 100,
  /** How recent the other's position has to be. */
  freshMs: 90_000,
  /** Without being seen together for this long, the stay starts again. */
  gapMs: 3 * 60_000,
  stayMs: 5 * 60_000,
  distrustMs: 10 * 60_000,
  /** The nearest ones, in a crowd. */
  people: 200,
  /** The phone sends one every 30 s; more often than this is not the app. */
  betweenMs: 10_000,
} as const;

/** The last good position of that person, and whether the one after it was an impossible jump. */
export type Last = { latitude: number; longitude: number; at: Date; jumped: boolean };

export type Verdict = 'good' | 'imprecise' | 'jump' | 'false';

/** One jump happens inside buildings and is only left out; two in a row, or a made-up position, are not believed. */
export function judge(
  last: Last | null,
  position: Omit<Position, 'visibilityId'>,
  now: Date,
): Verdict {
  if (position.simulated) return 'false';
  if (position.accuracy > TOGETHER.accuracy) return 'imprecise';
  if (!last) return 'good';
  const seconds = Math.max(1, (now.getTime() - last.at.getTime()) / 1000);
  if (metresBetween(last, position) / seconds <= TOGETHER.speed) return 'good';
  return last.jumped ? 'false' : 'jump';
}

type Point = { latitude: number; longitude: number };

function metresBetween(a: Point, b: Point): number {
  const radians = Math.PI / 180;
  const half = (from: number, to: number) => Math.sin(((to - from) * radians) / 2) ** 2;
  const h =
    half(a.latitude, b.latitude) +
    Math.cos(a.latitude * radians) *
      Math.cos(b.latitude * radians) *
      half(a.longitude, b.longitude);
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}
