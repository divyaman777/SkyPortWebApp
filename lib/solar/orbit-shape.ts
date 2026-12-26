/**
 * orbit-shape.ts
 *
 * The ellipse a body is following right now, from its position and velocity.
 */

import { dot, length, type Vec3 } from '@/lib/frames';
import { getBody } from './bodies';

export interface OrbitShape {
  /** Half the long axis, km. */
  a: number;
  e: number;
  /** Unit vectors in the orbit's plane: towards the closest point, and 90° ahead of it. */
  p: Vec3;
  q: Vec3;
}

const SUN_GM = 132712440041.94; // km³/s², JPL DE440
const G = 6.6743e-20;

/** Gravity of the central body, plus the orbiting one where it counts. */
function gravity(id: string, host: string | null): number {
  if (!host) return SUN_GM;
  return G * ((getBody(host)?.facts.massKg ?? 0) + (getBody(id)?.facts.massKg ?? 0));
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

/** `r` and `v` are relative to `host`, null for the Sun. Null when the path is not a closed orbit. */
export function orbitShape(id: string, host: string | null, r: Vec3, v: Vec3): OrbitShape | null {
  const gm = gravity(id, host);
  const [distance, speedSquared] = [length(r), dot(v, v)];
  const a = 1 / (2 / distance - speedSquared / gm);
  if (!(a > 0)) return null;
  const toPericentre = r.map((x, k) => ((speedSquared - gm / distance) * x - dot(r, v) * v[k]) / gm) as Vec3;
  const e = length(toPericentre);
  if (e > 0.995) return null;
  const normal = cross(r, v);
  const p = e > 1e-6 ? scale(toPericentre, 1 / e) : scale(r, 1 / distance);
  const ahead = cross(normal, p);
  return { a, e, p, q: scale(ahead, 1 / length(ahead)) };
}

/** Where on the ellipse the body is, as an eccentric anomaly. */
export function anomalyAt({ a, e, p, q }: OrbitShape, r: Vec3): number {
  return Math.atan2(dot(r, q) / (a * Math.sqrt(1 - e * e)), dot(r, p) / a + e);
}
