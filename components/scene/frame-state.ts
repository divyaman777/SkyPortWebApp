/**
 * Values every scene component needs each frame, computed once by FrameClock
 * (earth-scene.tsx) before anything else runs.
 */

import * as THREE from 'three';
import { eciToSceneAxes, moonPosition, sunPosition, type Vec3 } from '@/lib/frames';
import { advanceScale, getScaleBlend, sceneRadius } from '@/lib/space-scale';
import { latchFrameDate } from '@/lib/sim-clock';

/** Exaggerated height of the atmosphere and aurora in the whole-globe view. */
const GLOBE_VIEW_THICKNESS = 2.6;

export const frameState = {
  /** Sun position, km. */
  sun: [1, 0, 0] as Vec3,
  /** Unit vector to the Sun, scene axes. */
  sunDirection: new THREE.Vector3(1, 0, 0),
  /** Unit vector to the Moon, scene axes, scaled by how full it is (0-1). */
  moonlight: new THREE.Vector3(),
  /** Share of the Sun not hidden by Earth, seen from the camera (set by Sky). */
  sunVisible: 1,
  /** 1 = space or night sky; towards 0 as daylight hides the stars (set by Sky). */
  skyDarkness: 1,
  /** Vertical exaggeration of the thin layers around Earth; 1 = real. */
  atmosphereThickness: GLOBE_VIEW_THICKNESS,
};

export function advanceFrame(deltaSeconds: number): void {
  const date = latchFrameDate();
  advanceScale(deltaSeconds);
  frameState.sun = sunPosition(date);
  frameState.sunDirection.set(...eciToSceneAxes(frameState.sun)).normalize();
  frameState.moonlight.set(...eciToSceneAxes(moonPosition(date))).normalize();
  // Moonlight grows much faster than the lit area: a half Moon gives ~1/10 of a full one
  const fullness = (1 - frameState.moonlight.dot(frameState.sunDirection)) / 2;
  frameState.moonlight.multiplyScalar(fullness ** 3);
  frameState.atmosphereThickness = THREE.MathUtils.lerp(GLOBE_VIEW_THICKNESS, 1, getScaleBlend());
}

/** Inertial kilometres → scene position at the current scale. */
export function toScene(positionKm: Vec3, out: THREE.Vector3): THREE.Vector3 {
  const distance = Math.hypot(...positionKm);
  const k = sceneRadius(distance) / distance;
  return out.set(positionKm[0] * k, positionKm[2] * k, -positionKm[1] * k);
}

/** Convert lat/lon (degrees) to a position on the unrotated Earth group. */
export function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}
