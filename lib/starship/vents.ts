/**
 * vents.ts
 *
 * Where cold gas leaves a full rocket, and where the wind of the launch takes
 * it. SpaceX has published neither the places of the vents nor their flow: they
 * are placed as its photos show them.
 */

import * as THREE from 'three';

/** Wind at the launch, KBRO 21:53 UTC: 8 knots from 100°. Metres per second, x east and z south. */
const FROM = THREE.MathUtils.degToRad(100);
const LAUNCH_WIND = new THREE.Vector3(-Math.sin(FROM), 0, Math.cos(FROM)).multiplyScalar(8 * 0.5144);

const RADIUS = 4.5;
const SECONDS = 6; // until a plume has mixed with the air
const CLOSE = 4; // seconds after liftoff
export const PLUME_POINTS = 7;

/** Height above the booster's engines, compass direction, strength. */
const VENTS = [[44, 250, 1], [70, 300, 0.75], [96, 245, 0.7], [9, 215, 0.55]] as const;

export interface Plume {
  /** Its middle and its half width, from the vent on; metres on the axes of the pad. */
  points: THREE.Vector4[];
  strength: number;
  low: THREE.Vector3;
  high: THREE.Vector3;
  wind: THREE.Vector3;
}

const newPlume = (): Plume => ({ points: Array.from({ length: PLUME_POINTS }, () => new THREE.Vector4()), strength: 0, low: new THREE.Vector3(), high: new THREE.Vector3(), wind: LAUNCH_WIND });

/** @param base height of the booster's engines above the pad */
export function plumesAt(mission: number, base: number, out: Plume[]): Plume[] {
  VENTS.forEach(([height, azimuth, strength], v) => {
    const plume = (out[v] ??= newPlume());
    // Each breathes a little, on its own
    plume.strength = strength * (0.86 + 0.14 * Math.sin(mission * 0.9 + v * 2.1)) * (1 - THREE.MathUtils.smoothstep(mission, 0, CLOSE));
    const angle = THREE.MathUtils.degToRad(azimuth);
    plume.low.setScalar(Infinity);
    plume.high.setScalar(-Infinity);
    plume.points.forEach((point, k) => {
      const age = SECONDS * (k / (PLUME_POINTS - 1)) ** 1.4;
      const away = RADIUS + 7 * strength * (1 - Math.exp(-age / 0.9));
      const wide = 0.35 + 1.05 * strength * age ** 0.8;
      point.set(Math.sin(angle) * away + LAUNCH_WIND.x * age, base + height - age * 0.45, -Math.cos(angle) * away + LAUNCH_WIND.z * age, wide);
      for (const axis of ['x', 'y', 'z'] as const) {
        plume.low[axis] = Math.min(plume.low[axis], point[axis] - wide * 1.5);
        plume.high[axis] = Math.max(plume.high[axis], point[axis] + wide * 1.5);
      }
    });
  });
  return out;
}

/** How much vapour comes off the walls: until dry air and speed put an end to it. */
export const coldShare = (mission: number): number => (mission > 70 ? 0 : 1 - THREE.MathUtils.smoothstep(mission, 40, 70));
