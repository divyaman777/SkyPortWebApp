/**
 * jwst.ts
 *
 * JWST's real path around the Sun-Earth L2 point, from the JPL Horizons states
 * baked by scripts/fetch-jwst-ephemeris.mjs. Outside the baked years, or if
 * the file fails to load, it falls back to L2 itself: 1.5 million km from
 * Earth, directly away from the Sun.
 */

import { j2000ToEci, length, sunPosition, type StateVector, type Vec3 } from './frames';

interface JwstEphemeris {
  startMs: number;
  stepMs: number;
  states: number[][]; // [x, y, z, vx, vy, vz], J2000, km and km/s
}

const L2_DISTANCE_KM = 1500000;
let ephemeris: JwstEphemeris | null = null;

export async function loadJwstEphemeris(): Promise<void> {
  if (ephemeris) return;
  try {
    const res = await fetch('/data/jwst-ephemeris.json');
    if (res.ok) ephemeris = await res.json();
  } catch (err) {
    console.warn('[SKYPORT] JWST ephemeris unavailable, using the L2 point:', err);
  }
}

export function getJwstState(date: Date): StateVector {
  const sampled = ephemeris && interpolate(ephemeris, date.getTime());
  if (sampled) return { r: j2000ToEci(sampled.r, date), v: j2000ToEci(sampled.v, date) };

  const sun = sunPosition(date);
  const k = -L2_DISTANCE_KM / length(sun);
  return { r: [sun[0] * k, sun[1] * k, sun[2] * k], v: [0, 0, 0] };
}

/** Cubic Hermite: passes through every sample with the right velocity. */
export function interpolate(data: JwstEphemeris, ms: number): StateVector | null {
  const position = (ms - data.startMs) / data.stepMs;
  const i = Math.floor(position);
  if (i < 0 || i + 1 >= data.states.length) return null;

  const [a, b] = [data.states[i], data.states[i + 1]];
  const t = position - i;
  const h = data.stepMs / 1000;
  const [t2, t3] = [t * t, t * t * t];
  const axis = (k: number) => ({
    r: (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * a[k + 3] +
       (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * b[k + 3],
    v: ((6 * t2 - 6 * t) * (a[k] - b[k])) / h + (3 * t2 - 4 * t + 1) * a[k + 3] + (3 * t2 - 2 * t) * b[k + 3],
  });
  const [x, y, z] = [axis(0), axis(1), axis(2)];
  return { r: [x.r, y.r, z.r] as Vec3, v: [x.v, y.v, z.v] as Vec3 };
}
