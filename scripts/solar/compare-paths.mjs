/** Does a path that was recorded again fit the one that was known before? */

import { trackPosition } from '../../lib/track.mjs';

/** Shares of the distance to what it goes around. Around the Sun that is long, and paths are recorded finely. */
const MOST_DIFFERENCE = 0.05;
const MOST_DIFFERENCE_SUN = 0.005;

export const trackEnd = segments => Math.max(...segments.map(({ t }) => t.at(-1)));

/** Compares day by day from `from` to `to`; false if there is no day on which both are known. */
export function agrees(track, known, from, to) {
  let compared = 0;
  for (let day = from + 0.5; day < to; day++) {
    const [now, before] = [trackPosition(track, day), trackPosition(known, day)];
    if (!now || !before || now.center !== before.center) continue;
    compared++;
    const difference = Math.hypot(...now.r.map((x, k) => x - before.r[k]));
    const allowed = now.center === 'sun' ? MOST_DIFFERENCE_SUN : MOST_DIFFERENCE;
    if (!(difference < Math.hypot(...before.r) * allowed)) return false;
  }
  return compared > 0;
}

/** Compares the size, shape and plane of two orbits, but not the place in them, which predictions often miss. */
export function orbitsAgree(path, known, to) {
  if (path.host !== known.host) return false;
  const [now, before] = [path, known].map(({ from, step, at }) => at.filter((_, k) => from + k * step < to));
  const count = Math.min(now.length, before.length);
  for (let k = 0; k < count; k++) {
    const [size, ...shape] = now[k].slice(0, 5);
    const [sizeBefore, ...shapeBefore] = before[k].slice(0, 5);
    if (!(Math.abs(size / sizeBefore - 1) < MOST_DIFFERENCE)) return false;
    if (!shape.every((x, n) => Math.abs(x - shapeBefore[n]) < MOST_DIFFERENCE)) return false;
  }
  return count > 0;
}
