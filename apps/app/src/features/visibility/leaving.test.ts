import { expect, it } from 'vitest';
import { type Fix, follow, NOWHERE } from './leaving';

const start: Fix = { latitude: 40.4169, longitude: -3.7035, accuracy: 15 };
/** About 111 m for each thousandth of a degree of latitude. */
const at = (metres: number, accuracy = 15): Fix => ({
  latitude: start.latitude + metres / 111_195,
  longitude: start.longitude,
  accuracy,
});

/** Whether each fix, one after another, ends the visibility. */
function walk(...fixes: Fix[]) {
  let place = NOWHERE;
  return fixes.map((fix) => {
    const next = follow(place, fix);
    place = next.place;
    return next.left;
  });
}

it('ends after two reliable positions in a row further than 300 metres', () => {
  expect(walk(start, at(340), at(350))).toEqual([false, false, true]);
});

it('goes on nearer than that', () => {
  expect(walk(start, at(290), at(295), at(290))).not.toContain(true);
});

it('gives the benefit of the doubt of how precise each position is', () => {
  expect(walk(start, at(370, 60), at(370, 60))).not.toContain(true);
  expect(walk(start, at(380, 60), at(380, 60))).toContain(true);
});

it('does not take one jump of the signal for leaving', () => {
  expect(walk(start, at(900), at(10), at(900), at(10))).not.toContain(true);
});

it('does not count what is not precise, neither to leave nor as the start', () => {
  expect(walk(start, at(900, 200), at(900, 200))).not.toContain(true);
  expect(walk(at(900, 200), start, at(20), at(30))).not.toContain(true);
  expect(walk(start, at(400), at(400, 200), at(400))).toEqual([false, false, false, true]);
});
