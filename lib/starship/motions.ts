/**
 * motions.ts
 *
 * What moves on the vehicles themselves during the flight: flaps, frost, heat
 * and the satellites that leave. SpaceX publishes none of this; it is set so that
 * it looks as in the videos of the flights, at the published times.
 */

import * as THREE from 'three';
import { curve, type Key } from '../ride/curves';
import type { FlightEvent } from './flight';

type Times = Record<FlightEvent, number>;

const smooth = THREE.MathUtils.smoothstep;

/** Frost falls off as the wall shakes and the propellant runs out. */
export const frostAt = (time: number): number => 1 - 0.62 * smooth(time, 0, 45) - 0.3 * smooth(time, 60, 140);

/** 0 = in line with the hull, 1 = folded back. */
export interface FlapFold { forward: number; aft: number }

export function flapsAt(time: number, times: Times, out: FlapFold): FlapFold {
  const { entry, shipFlip, shipCatch, deorbitEnd } = times;
  if (time < deorbitEnd) return Object.assign(out, { forward: 0, aft: 0 });
  // They keep moving a little: that is how the ship steers
  const steering = 0.05 * Math.sin(time * 0.9) + 0.035 * Math.sin(time * 2.3 + 1);
  const falling: Key[] = [[entry - 600, 0.5], [entry, 0.42], [entry + 900, 0.3], [entry + 1150, 0.46], [shipFlip, 0.46]];
  const fold = curve(falling, time) + steering * smooth(time, entry - 100, entry);
  const flip = smooth(time, shipFlip - 0.5, shipFlip + 1.6);
  const upright = smooth(time, shipFlip + 4, shipCatch - 4);
  out.forward = THREE.MathUtils.lerp(fold, THREE.MathUtils.lerp(0.02, 0.9, upright), flip);
  out.aft = THREE.MathUtils.lerp(fold + 0.05, 0.95, flip);
  return out;
}

/** The glow of the air around the ship, 0 to 1: from about 100 km height, strongest 13 to 15 minutes into the entry. */
export function plasmaAt(time: number, { entry }: Times): number {
  const since = time - entry;
  return smooth(since, 60, 620) * (1 - smooth(since, 900, 1060));
}

/** Satellites leave at even steps between the published start and end. */
export const satelliteAge = (index: number, count: number, time: number, { deployStart, deployEnd }: Times): number =>
  time - (deployStart + ((deployEnd - deployStart) * index) / count);

/** Metres per second at which each slides out of the slot. */
export const SATELLITE_SPEED = 0.42;
