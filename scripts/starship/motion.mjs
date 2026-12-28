/** Laws of motion on a turning, slightly flattened Earth. Everything in metres, kilograms and seconds. */

export const EARTH = { mu: 3.986004418e14, equator: 6_378_137, flattening: 1 / 298.257223563, j2: 1.08262668e-3, spin: 7.2921159e-5 };
const E2 = EARTH.flattening * (2 - EARTH.flattening);
export const DEG = Math.PI / 180;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = a => Math.sqrt(dot(a, a));
export const unit = a => scale(a, 1 / (length(a) || 1));
/** Part of a at right angles to the unit vector n. */
export const across = (a, n) => add(a, n, -dot(a, n));
export const mix = (a, b, share) => a + (b - a) * share;
export const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
export const smooth = (x, from, to) => { const s = clamp((x - from) / (to - from), 0, 1); return s * s * (3 - 2 * s); };

/** Turned about the unit vector n. */
export function turned(a, n, angle) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return add(add(scale(a, c), cross(n, a), s), n, dot(n, a) * (1 - c));
}

// ─── Places ──────────────────────────────────────────────────
// Two frames share the axis of the Earth: one is fixed to the stars, the other turns with the ground.
// They coincide at liftoff.

export const toGround = (a, time) => turned(a, [0, 0, 1], -EARTH.spin * time);
export const toStars = (a, time) => turned(a, [0, 0, 1], EARTH.spin * time);

/** East, north and up at a place, in the frame of the ground. */
export function compass(lat, lon) {
  const [sp, cp, sl, cl] = [Math.sin(lat * DEG), Math.cos(lat * DEG), Math.sin(lon * DEG), Math.cos(lon * DEG)];
  return { east: [-sl, cl, 0], north: [-sp * cl, -sp * sl, cp], up: [cp * cl, cp * sl, sp] };
}

export function groundPoint(lat, lon, height) {
  const n = EARTH.equator / Math.sqrt(1 - E2 * Math.sin(lat * DEG) ** 2);
  const flat = (n + height) * Math.cos(lat * DEG);
  return [flat * Math.cos(lon * DEG), flat * Math.sin(lon * DEG), (n * (1 - E2) + height) * Math.sin(lat * DEG)];
}

/** Latitude, longitude (degrees) and height above the sea of a point in the frame of the ground. */
export function placeOf([x, y, z]) {
  const flat = Math.hypot(x, y);
  let lat = Math.atan2(z, flat * (1 - E2));
  let height = 0;
  for (let k = 0; k < 4; k++) {
    const n = EARTH.equator / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
    height = flat / Math.cos(lat) - n;
    lat = Math.atan2(z, flat * (1 - (E2 * n) / (n + height)));
  }
  return { lat: lat / DEG, lon: Math.atan2(y, x) / DEG, height };
}

/** The air turns with the Earth. */
export const throughAir = (r, v) => add(v, cross([0, 0, EARTH.spin], r), -1);

export function gravity(r) {
  const d = length(r);
  const k = 1.5 * EARTH.j2 * (EARTH.equator / d) ** 2;
  const z = 5 * (r[2] / d) ** 2;
  const g = -EARTH.mu / d ** 3;
  return [g * r[0] * (1 + k * (1 - z)), g * r[1] * (1 + k * (1 - z)), g * r[2] * (1 + k * (3 - z))];
}

// ─── Integration ─────────────────────────────────────────────

/**
 * Runge-Kutta, fourth order.
 * @param state { time, r, v, mass } in the frame of the stars
 * @param forces (state) => { push: acceleration without gravity, flow: kg/s }
 */
export function step(state, forces, dt) {
  const slope = s => { const { push, flow } = forces(s); return { r: s.v, v: add(gravity(s.r), push), mass: -flow }; };
  const go = (k, h) => ({ time: state.time + h, r: add(state.r, k.r, h), v: add(state.v, k.v, h), mass: state.mass + k.mass * h });
  const a = slope(state);
  const b = slope(go(a, dt / 2));
  const c = slope(go(b, dt / 2));
  const d = slope(go(c, dt));
  const sum = key => [0, 1, 2].map(i => (a[key][i] + 2 * b[key][i] + 2 * c[key][i] + d[key][i]) / 6);
  return { time: state.time + dt, r: add(state.r, sum('r'), dt), v: add(state.v, sum('v'), dt), mass: state.mass + ((a.mass + 2 * b.mass + 2 * c.mass + d.mass) / 6) * dt };
}

/** Flies until a time; `log` receives every state on the way, the first and the last included. */
export function fly(state, forces, until, dt, log = null) {
  let now = state;
  log?.(now);
  while (now.time < until - 1e-6) {
    now = step(now, forces, Math.min(dt, until - now.time));
    log?.(now);
  }
  return now;
}

/** Size and shape of the free orbit that a state is on. Heights are above the equator's radius. */
export function orbitOf({ r, v }) {
  const [d, h] = [length(r), cross(r, v)];
  const energy = dot(v, v) / 2 - EARTH.mu / d;
  const a = -EARTH.mu / (2 * energy);
  const e = Math.sqrt(Math.max(0, 1 - dot(h, h) / (EARTH.mu * a)));
  const ecc = add(scale(cross(v, h), 1 / EARTH.mu), unit(r), -1);
  const anomaly = Math.atan2(dot(cross(ecc, r), unit(h)), dot(ecc, r));
  return { a, e, perigee: a * (1 - e) - EARTH.equator, apogee: a * (1 + e) - EARTH.equator, inclination: Math.acos(h[2] / length(h)) / DEG, anomaly, normal: unit(h) };
}

/** Seconds from a state to its highest point. */
export function timeToApogee(state) {
  const { a, e, anomaly } = orbitOf(state);
  const eccentric = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(anomaly / 2), Math.sqrt(1 + e) * Math.cos(anomaly / 2));
  const mean = eccentric - e * Math.sin(eccentric);
  const rate = Math.sqrt(EARTH.mu / a ** 3);
  return ((((Math.PI - mean) / rate) % ((2 * Math.PI) / rate)) + (2 * Math.PI) / rate) % ((2 * Math.PI) / rate);
}

// ─── Solving ─────────────────────────────────────────────────

/**
 * Newton's method for as many unknowns as wishes.
 * @param miss (unknowns) => how far off each wish is, in units where 1 is a small miss
 * @param steps how far to move each unknown to feel its effect
 * @param most how far each unknown may go in one try: far from the solution, the slopes mislead
 */
export function solve(miss, start, steps, { tries = 40, name = '', small = 1e-3, most = steps.map(() => Infinity) } = {}) {
  let x = [...start];
  let error = miss(x);
  const size = e => Math.hypot(...e);
  for (let k = 0; k < tries && size(error) > small; k++) {
    const columns = x.map((_, i) => { const moved = [...x]; moved[i] += steps[i]; return miss(moved).map((e, j) => (e - error[j]) / steps[i]); });
    const move = linear(columns, error);
    let share = Math.min(1, ...move.map((m, i) => most[i] / (Math.abs(m) || 1e-12)));
    const least = share / 512;
    for (; share > least; share /= 2) {
      const next = x.map((value, i) => value - move[i] * share);
      const nextError = miss(next);
      if (size(nextError) < size(error)) { x = next; error = nextError; break; }
    }
    if (share <= least) break;
  }
  if (!(size(error) < 1)) throw new Error(`${name}: no solution; still off by ${error.map(e => e.toFixed(2))} at ${x.map(v => v.toPrecision(5))}`);
  return x;
}

/** Solves sum(columns[i] * x[i]) = b by elimination. */
function linear(columns, b) {
  const n = b.length;
  const rows = b.map((value, j) => [...columns.map(column => column[j]), value]);
  for (let i = 0; i < n; i++) {
    const pivot = rows.slice(i).reduce((best, row, k) => (Math.abs(row[i]) > Math.abs(rows[best][i]) ? k + i : best), i);
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let j = i + 1; j < n; j++) {
      const share = rows[j][i] / rows[i][i];
      for (let k = i; k <= n; k++) rows[j][k] -= share * rows[i][k];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (rows[i][n] - rows[i].slice(i + 1, n).reduce((sum, value, k) => sum + value * x[i + 1 + k], 0)) / rows[i][i];
  return x;
}
