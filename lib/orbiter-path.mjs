/**
 * Where a spacecraft in orbit around the Moon or a planet is. Its orbit is
 * recorded every day or so as an ellipse; between two records the ellipse
 * changes evenly. Shared by the app and by scripts/build-orbiters.mjs, which
 * records how far off that ever is.
 *
 * The ellipse is written down in a form that has no special cases for round or
 * flat orbits (equinoctial elements): h, k = e·sin, e·cos of the direction of
 * the closest point; p, q = tan(i/2)·sin, ·cos of the node.
 *
 * @typedef {object} OrbiterPath
 * @property {string} host   the world it goes around
 * @property {number} from   days since J2000 (TT) of the first record
 * @property {number} step   days between records
 * @property {number} rate   mean turning, rad per day
 * @property {number} errorKm  typical error, km
 * @property {[number, number, number, number, number, number][]} at
 *           a (km), h, k, p, q, and mean longitude minus rate × time (rad)
 */

import { eccentricAnomaly } from './moon-orbit.mjs';

/** The day of the last record. */
export const orbiterEnd = ({ from, step, at }) => from + step * (at.length - 1);

/**
 * Position relative to the world it orbits, km, ecliptic J2000 axes. Null outside the recorded time.
 * @param {OrbiterPath} path
 * @param {number} days  since J2000 (TT)
 * @returns {[number, number, number] | null}
 */
export function orbiterOffset(path, days) {
  const place = (days - path.from) / path.step;
  if (!(place >= 0) || place > path.at.length - 1) return null;
  const index = Math.min(path.at.length - 2, Math.floor(place));
  const [before, after] = [path.at[index], path.at[index + 1]];
  const [a, h, k, p, q, ahead] = before.map((value, n) => value + (after[n] - value) * (place - index));

  const longitude = ahead + path.rate * (days - path.from);
  const e = Math.hypot(h, k);
  const closest = Math.atan2(h, k);
  const E = eccentricAnomaly(longitude - closest, e);
  const along = a * (Math.cos(E) - e);
  const across = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const [c, s] = [Math.cos(closest), Math.sin(closest)];
  const [x, y] = [along * c - across * s, along * s + across * c];
  // Two axes in the plane of the orbit
  const scale = 1 / (1 + p * p + q * q);
  const f = [(1 - p * p + q * q) * scale, 2 * p * q * scale, -2 * p * scale];
  const g = [2 * p * q * scale, (1 + p * p - q * q) * scale, 2 * q * scale];
  return [x * f[0] + y * g[0], x * f[1] + y * g[1], x * f[2] + y * g[2]];
}
