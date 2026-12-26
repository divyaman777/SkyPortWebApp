/**
 * Flight paths baked from JPL Horizons as a chain of positions and velocities,
 * joined by cubic curves. Shared by the app and scripts/build-tracks.mjs,
 * which picks the points so that the curves stay within a known distance of
 * the real path.
 *
 * @typedef {object} TrackSegment
 * @property {string} center   what the positions are relative to: "sun" or a planet
 * @property {number[]} t      days since J2000 (TT), ascending
 * @property {number[]} r      x, y, z per point, km, ecliptic J2000 axes
 * @property {number[]} v      km/s
 */

const DAY_SECONDS = 86400;

/** Position at `t` on the curve between points k and k + 1. */
export function hermite({ t: times, r, v }, k, t) {
  const span = times[k + 1] - times[k];
  const s = (t - times[k]) / span;
  const [s2, s3] = [s * s, s * s * s];
  const [h00, h10, h01, h11] = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, 3 * s2 - 2 * s3, s3 - s2];
  const seconds = span * DAY_SECONDS;
  const [a, b] = [k * 3, k * 3 + 3];
  return [0, 1, 2].map(axis =>
    h00 * r[a + axis] + h10 * seconds * v[a + axis] + h01 * r[b + axis] + h11 * seconds * v[b + axis]);
}

/** The interval that holds `t`; the ends count as inside. */
export function intervalAt(times, t) {
  let [low, high] = [0, times.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (times[middle] <= t) low = middle;
    else high = middle;
  }
  return low;
}

/** @returns {{ center: string, r: [number, number, number] } | null} null outside the recorded time */
export function trackPosition(segments, t) {
  const segment = segments.find(({ t: times }) => t >= times[0] && t <= times[times.length - 1]);
  return segment ? { center: segment.center, r: hermite(segment, intervalAt(segment.t, t), t) } : null;
}
