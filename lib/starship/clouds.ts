/**
 * clouds.ts
 *
 * The clouds of steam at the pad: which of them stands there at a moment, and
 * between which of its computed moments that lies. They come from a flow
 * simulation (scripts/build-starship-clouds.mjs), one picture file for each moment.
 */

import * as THREE from 'three';
import times from './cloud-times.json';
import { TRENCH } from './pad';

export type CloudName = 'launch' | 'booster' | 'ship';

export interface CloudKind {
  /** Seconds after liftoff of its moments, in the order of its files. */
  times: readonly number[];
  /** Cells along the trench, upwards and across it, and the side of each in metres. */
  cells: readonly [number, number, number];
  cell: number;
  /** Seconds in which the last moment fades away. */
  fading: number;
  /** From when to when the steam grows old: nothing stirs it any more. */
  ages: readonly [from: number, to: number];
}

const CELL = 20 / 3;
export const CLOUDS: Record<CloudName, CloudKind> = {
  launch: { times: times.launch, cells: [216, 72, 120], cell: CELL, fading: 40, ages: [14, 40] },
  booster: { times: times.booster, cells: [120, 36, 96], cell: CELL, fading: 30, ages: [390, 404] },
  ship: { times: times.ship, cells: [120, 36, 96], cell: CELL, fading: 30, ages: [81130, 81144] },
};

export const cloudFile = (name: CloudName, moment: number): string => `/data/starship-clouds/${name}-${String(moment).padStart(2, '0')}.webp`;

export interface CloudMoment {
  name: CloudName;
  /** The computed moments before and after, and how far it is from the first to the second. */
  before: number;
  after: number;
  share: number;
  /** Seconds since the first of them, and until the second. */
  since: number;
  until: number;
  /** 1 = as computed, 0 = gone. */
  strength: number;
  /** 0 = boiling, 1 = an old, soft cloud. */
  age: number;
}

/** @param time seconds after liftoff */
export function cloudAt(time: number): CloudMoment | null {
  for (const name of Object.keys(CLOUDS) as CloudName[]) {
    const { times, fading, ages } = CLOUDS[name];
    const last = times.length - 1;
    if (time < times[0] || time > times[last] + fading) continue;
    const before = Math.min(last, times.findLastIndex(moment => moment <= time));
    const after = Math.min(last, before + 1);
    const gap = times[after] - times[before];
    return {
      name, before, after, share: gap > 0 ? (time - times[before]) / gap : 0,
      since: time - times[before], until: gap > 0 ? times[after] - time : 0,
      strength: Math.min(1, (time - times[0]) / 1.5) * (1 - THREE.MathUtils.smoothstep(time, times[last], times[last] + fading)),
      age: THREE.MathUtils.smoothstep(time, ...ages),
    };
  }
  return null;
}

/** Turns pad axes into those of the box that the clouds were computed in: x along the trench, y up. */
export const TO_CLOUD_BOX = new THREE.Matrix4().makeRotationY(TRENCH.heading);
