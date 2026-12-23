/** Leaving the place ends the visibility (FR-016). All of it happens in the phone: the start is never sent. */
export type Fix = { latitude: number; longitude: number; accuracy: number };
export type Place = { start?: Fix; far: boolean };

export const NOWHERE: Place = { far: false };

const AWAY_METRES = 300;
/** Less precise than this says little about where the phone is. */
const RELIABLE_METRES = 65;

export const isReliable = (fix: Fix) => fix.accuracy <= RELIABLE_METRES;

/** The nearest they can be, as neither position is exact (research D11). Below zero, they may be the same place. */
export const apart = (a: Fix, b: Fix) => metresBetween(a, b) - a.accuracy - b.accuracy;

/** One far position may be a jump of the signal inside a building: it takes two in a row. */
export function follow(place: Place, fix: Fix): { place: Place; left: boolean } {
  if (!isReliable(fix)) return { place, left: false };
  if (!place.start) return { place: { start: fix, far: false }, left: false };
  const far = apart(place.start, fix) > AWAY_METRES;
  return { place: { ...place, far }, left: far && place.far };
}

function metresBetween(a: Fix, b: Fix): number {
  const radians = Math.PI / 180;
  const half = (from: number, to: number) => Math.sin(((to - from) * radians) / 2) ** 2;
  const h =
    half(a.latitude, b.latitude) +
    Math.cos(a.latitude * radians) *
      Math.cos(b.latitude * radians) *
      half(a.longitude, b.longitude);
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}
