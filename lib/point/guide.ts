/** Leads the eye: how to turn the phone towards something, and what lies in the middle of the screen. */

import * as THREE from 'three';
import { shortestTurn, spotOf } from './phone-pose';

export interface Guidance {
  /** Between the middle of the screen and the target, degrees. */
  away: number;
  /** On the screen, in radians: 0 = to the right, a quarter turn = up. */
  bearing: number;
  text: string;
}

export const FOUND = 4; // degrees
const [CLEARLY_ASIDE, CLEARLY_HIGHER] = [10, 6];
const inside = new THREE.Vector3(), ahead = new THREE.Vector3(), inverse = new THREE.Quaternion();

export function guideTo(target: THREE.Vector3, turn: THREE.Quaternion): Guidance {
  inside.copy(target).applyQuaternion(inverse.copy(turn).invert());
  const away = THREE.MathUtils.radToDeg(Math.acos(Math.min(1, Math.max(-1, -inside.z))));
  const bearing = Math.atan2(inside.y, inside.x);
  if (away < FOUND) return { away, bearing, text: 'Right here' };

  const [to, from] = [spotOf(target), spotOf(ahead.set(0, 0, -1).applyQuaternion(turn))];
  const aside = shortestTurn(to.azimuth - from.azimuth);
  const higher = to.elevation - from.elevation;
  // High up, a large turn around oneself is only a small step across the sky
  const across = Math.abs(aside) * Math.cos(THREE.MathUtils.degToRad(Math.max(to.elevation, from.elevation)));
  const sideways = across > CLEARLY_ASIDE ? (Math.abs(aside) > 150 ? 'Turn around' : aside > 0 ? 'Turn right' : 'Turn left') : null;
  const upwards = Math.abs(higher) > CLEARLY_HIGHER ? (higher > 0 ? 'look higher' : 'look lower') : null;
  const text = [sideways, upwards].filter(part => part !== null).join(' and ') || 'Nearly there';
  return { away, bearing, text: text.charAt(0).toUpperCase() + text.slice(1) };
}

/** How near the middle something has to be to be meant, degrees. The more people look for it, the more. */
export const REACH = { station: 6, moon: 5, sun: 5, planet: 4.5, star: 3.2, satellite: 2.4 } as const;
/** For what nobody is likely to mean: one of the satellites, which are near everything, or a star that the daylight hides. */
const HANDICAP = 0.35;
const HOLDS_ON = 1.35; // so that the name does not flicker between two neighbours

export interface Aim { id: string; kind: keyof typeof REACH; away: number; isUnlikely: boolean }

/** Which of the things near the middle is meant; the one that was meant before keeps its place a little longer. */
export function pickAimed(near: Aim[], before: string | null): string | null {
  let best: { id: string; score: number } | null = null;
  for (const { id, kind, away, isUnlikely } of near) {
    const score = (away / REACH[kind] + (isUnlikely ? HANDICAP : 0)) / (id === before ? HOLDS_ON : 1);
    if (score < 1 && (!best || score < best.score)) best = { id, score };
  }
  return best?.id ?? null;
}
