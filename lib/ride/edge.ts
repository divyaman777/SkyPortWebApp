/**
 * edge.ts
 *
 * How high Earth's edge stands in the picture during the climb. It sinks at
 * another time over every city, because each ride turns towards the station by
 * its own way.
 */

import * as THREE from 'three';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';
import type { Director, Shot } from './director';

const AIR_KM = 40; // what glows blue above the ground
const COLUMNS = [-1, 0, 1];
const ROWS = 200;
const TIME_STEP = 0.05;
/** After this the ride has turned to the space station. */
const LAST_LOOK_BACK = 18.4;

/** Share of the picture above Earth's edge, where it stands highest: 0 when no sky is left, 1 without any Earth. */
export function skyAboveEdge({ eye, turn, fov }: Pick<Shot, 'eye' | 'turn' | 'fov'>, aspect: number): number {
  const down = eye.clone().normalize().negate();
  const dip = Math.sqrt(1 - Math.min(1, (EARTH_RADIUS_KM + AIR_KM) / eye.length()) ** 2);
  const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const ray = new THREE.Vector3();
  for (let row = 0; row <= ROWS; row++) {
    const y = half * (1 - (2 * row) / ROWS);
    if (COLUMNS.some(x => ray.set(x * half * aspect, y, -1).normalize().applyQuaternion(turn).dot(down) >= dip)) return row / ROWS;
  }
  return 1;
}

/** The first time from `time` on at which that share of the picture is sky. */
export function whenSkyIsOpen(director: Pick<Director, 'at'>, aspect: number, share: number, time: number): number {
  for (let t = time; t < LAST_LOOK_BACK; t += TIME_STEP) if (skyAboveEdge(director.at(t), aspect) >= share) return t;
  return LAST_LOOK_BACK;
}
