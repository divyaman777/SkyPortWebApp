/**
 * catalog-positions.ts
 *
 * Where the catalogue satellites are right now, on the CPU. The worker behind
 * the 3D layer already computes them all, so everything else (picking, "what
 * is above me") reads its keyframes instead of running SGP4 17,000 times more.
 */

import type { CatalogEntry } from './catalog';
import type { CatalogKeyframe } from './catalog.worker';
import type { Vec3 } from './frames';

export type KeyframePair = [CatalogKeyframe, CatalogKeyframe];

/** Writes one satellite's inertial position, km; false if it has none. */
export type PositionReader = (index: number, out: Vec3) => boolean;

/** The same cubic the GPU draws with; `phase` is 0 at the first keyframe and 1 at the second. */
export function readPositions([a, b]: KeyframePair, phase: number): PositionReader {
  const span = (b.ms - a.ms) / 1000;
  const [t, t2, t3] = [phase, phase ** 2, phase ** 3];
  const [fromA, alongA, fromB, alongB] = [2 * t3 - 3 * t2 + 1, (t3 - 2 * t2 + t) * span, 3 * t2 - 2 * t3, (t3 - t2) * span];
  return (index, out) => {
    const o = index * 4;
    if (a.positions[o + 3] * b.positions[o + 3] === 0) return false;
    for (let k = 0; k < 3; k++) {
      out[k] =
        fromA * a.positions[o + k] + alongA * a.velocities[o + k] +
        fromB * b.positions[o + k] + alongB * b.velocities[o + k];
    }
    return true;
  };
}

let latest: { entries: CatalogEntry[]; pair: KeyframePair } | null = null;

/** Called by the 3D layer for every frame; null while there are no usable positions. */
export function publishKeyframes(entries: CatalogEntry[], pair: KeyframePair | null): void {
  latest = pair && { entries, pair };
}

/** The catalogue at `date`, or null if its positions are not known for then. */
export function catalogAt(date: Date): { entries: CatalogEntry[]; read: PositionReader } | null {
  if (!latest) return null;
  const [a, b] = latest.pair;
  const phase = (date.getTime() - a.ms) / (b.ms - a.ms);
  if (phase < -0.5 || phase > 1.5) return null; // the clock has just jumped
  return { entries: latest.entries, read: readPositions(latest.pair, Math.min(1, Math.max(0, phase))) };
}
