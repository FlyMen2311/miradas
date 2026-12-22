/** Leaving the place ends the visibility (FR-016). All of it happens in the phone: the start is never sent. */
export type Fix = { latitude: number; longitude: number; accuracy: number };
export type Place = { start?: Fix; far: boolean };

export const NOWHERE: Place = { far: false };

const AWAY_METRES = 300;
/** Less precise than this says little about where the phone is. */
const RELIABLE_METRES = 65;

/** One far position may be a jump of the signal inside a building: it takes two in a row. */
export function follow(place: Place, fix: Fix): { place: Place; left: boolean } {
  if (fix.accuracy > RELIABLE_METRES) return { place, left: false };
  if (!place.start) return { place: { start: fix, far: false }, left: false };
  // The nearest it can be, as neither position is exact (research D11).
  const metres = metresBetween(place.start, fix) - place.start.accuracy - fix.accuracy;
  const far = metres > AWAY_METRES;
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
