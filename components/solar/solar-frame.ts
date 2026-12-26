/**
 * What every part of the solar system scene reads during a frame.
 *
 * The scene spans from metres to a hundred billion kilometres, far beyond what
 * graphics hardware can hold. So the camera always sits at the origin, and one
 * unit is always the distance from the camera to what it is looking at.
 */

import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { arrival, positionOf } from '@/lib/solar/ephemeris';
import { surfacePosition } from '@/lib/solar/orientation';

export const solarFrame = {
  /** Days since J2000. */
  days: 0,
  /** The camera, km from the Sun. */
  eye: [0, 0, 0] as Vec3,
  unitsPerKm: 1,
  /** Height of the view in CSS pixels per unit of tangent: size on screen = this × size ÷ distance. */
  pixelsPerTangent: 1,
};

/** Equator axes (z towards the celestial north pole) → scene axes (y towards the ecliptic north pole). */
export const SKY_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - THREE.MathUtils.degToRad(23.4392911), 0, 0));

/** Ecliptic axes → scene axes, where y points up. */
export const toSceneAxes = (v: Vec3, out: THREE.Vector3): THREE.Vector3 => out.set(v[0], v[2], -v[1]);

/** Where a point, given in km from the Sun, is in the scene. */
export function toScene(position: Vec3, out: THREE.Vector3): THREE.Vector3 {
  const { eye, unitsPerKm: k } = solarFrame;
  return out.set((position[0] - eye[0]) * k, (position[2] - eye[2]) * k, -(position[1] - eye[1]) * k);
}

/** Where to show a body now: spacecraft that have arrived stay with the world they orbit. */
export function shownPosition(id: string, days: number): Vec3 | null {
  const body = getBody(id);
  if (body?.place) return surfacePosition(body, days);
  const arrived = arrival(id, days);
  return positionOf(arrived ? arrived.world : id, days);
}

export const pixelRadius = (radiusKm: number, distance: number): number =>
  (solarFrame.pixelsPerTangent * radiusKm * solarFrame.unitsPerKm) / distance;
