/** How bright the Earth is drawn from where the camera is. */

import * as THREE from 'three';
import { curve, smoothSteps, type Key } from '@/lib/ride/curves';
import { rideFrame } from './ride-frame';

/** By the sine of the Sun's height. */
const LOW_FLIGHT_EXPOSURE: Key[] = [[-0.05, 3.6], [0.08, 2.7], [0.2, 1.6], [0.4, 0.9], [0.8, 0.62]];
const ORBIT_EXPOSURE: Key[] = [[-0.05, 1.3], [0.15, 1], [0.45, 0.5]];

/** Like a camera's: stop down over the sunlit land, open up where the light is low. */
export function earthExposure(): number {
  const { shot, altitudeKm } = rideFrame;
  if (!shot) return 1;
  const sunHeight = shot.eye.dot(shot.sun) / shot.eye.length();
  const overLand = curve(LOW_FLIGHT_EXPOSURE, sunHeight);
  const inOrbit = curve(ORBIT_EXPOSURE, sunHeight);
  const near = THREE.MathUtils.lerp(overLand, inOrbit, smoothSteps(altitudeKm, 30, 260));
  return THREE.MathUtils.lerp(near, 0.8, smoothSteps(altitudeKm, 1500, 30_000));
}
