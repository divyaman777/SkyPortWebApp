/** Smooth ways from one value to another, for the camera's path. */

import * as THREE from 'three';

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** 0 before `from`, 1 after `to`, without a jerk at either end. */
export function ease(time: number, from: number, to: number): number {
  const k = clamp01((time - from) / (to - from));
  return k * k * k * (k * (6 * k - 15) + 10);
}

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Between two distances: each second covers the same share of what is left, however far that is. */
export const lerpLog = (a: number, b: number, k: number): number => Math.exp(lerp(Math.log(a), Math.log(b), k));

export type Key = readonly [time: number, value: number];

/** Through all keys, with a tangent that never overshoots (Fritsch-Carlson). */
export function curve(keys: readonly Key[], time: number): number {
  if (time <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (time >= keys[last][0]) return keys[last][1];
  const i = keys.findIndex(([t]) => time < t) - 1;
  const slope = (k: number): number => (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]);
  const tangent = (k: number): number => {
    if (k === 0 || k === last) return 0; // comes from and goes to rest
    const [before, after] = [slope(k - 1), slope(k)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [[t0, v0], [t1, v1]] = [keys[i], keys[i + 1]];
  const width = t1 - t0;
  const x = (time - t0) / width;
  const [x2, x3] = [x * x, x * x * x];
  return v0 * (2 * x3 - 3 * x2 + 1) + tangent(i) * width * (x3 - 2 * x2 + x) + v1 * (3 * x2 - 2 * x3) + tangent(i + 1) * width * (x3 - x2);
}

/** The same through distances, which span many powers of ten. */
export const curveLog = (keys: readonly Key[], time: number): number => Math.exp(curve(keys.map(([t, v]) => [t, Math.log(v)] as const), time));

const axis = new THREE.Vector3();
/** Turns one direction into another along the shortest way. Both have length 1. */
export function turnTowards(from: THREE.Vector3, to: THREE.Vector3, share: number, out: THREE.Vector3): THREE.Vector3 {
  axis.crossVectors(from, to);
  const sine = axis.length();
  const angle = Math.atan2(sine, from.dot(to));
  if (sine < 1e-9) return out.copy(share < 0.5 ? from : to);
  return out.copy(from).applyAxisAngle(axis.divideScalar(sine), angle * share);
}

export function smoothSteps(value: number, from: number, to: number): number {
  const k = clamp01((value - from) / (to - from));
  return k * k * (3 - 2 * k);
}
