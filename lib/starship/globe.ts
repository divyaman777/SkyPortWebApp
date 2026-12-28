/**
 * globe.ts
 *
 * From the launch pad's axes (metres, x east, y up, z south) to those that the
 * Earth is drawn on (km from its centre, y to the north pole), at any date.
 */

import * as THREE from 'three';
import { eciToSceneAxes, sunPosition } from '@/lib/frames';
import { getGMST } from '@/lib/satellite-engine';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';

const POLE = new THREE.Vector3(0, 1, 0);

export class PadOnGlobe {
  /** Pad axes on an Earth that does not turn. */
  private readonly fixed: THREE.Quaternion;

  constructor({ lat, lon }: { lat: number; lon: number }) {
    const [p, l] = [THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(lon)];
    const east = new THREE.Vector3(-Math.sin(l), 0, -Math.cos(l));
    const up = new THREE.Vector3(Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l));
    this.fixed = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, east.clone().cross(up)));
  }

  /** Turns directions on pad axes into directions on the Earth's. */
  turnAt(date: Date, out = new THREE.Quaternion()): THREE.Quaternion {
    return out.setFromAxisAngle(POLE, getGMST(date)).multiply(this.fixed);
  }

  /** A place in metres from the pad → km from the Earth's centre. */
  toEarth(place: THREE.Vector3, turn: THREE.Quaternion, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(place.x / 1000, place.y / 1000 + EARTH_RADIUS_KM, place.z / 1000).applyQuaternion(turn);
  }

  /** Unit vector to the Sun on the Earth's axes. */
  static sunAt(date: Date): THREE.Vector3 {
    return new THREE.Vector3(...eciToSceneAxes(sunPosition(date))).normalize();
  }
}

export const EARTH_RADIUS_M = EARTH_RADIUS_KM * 1000;

/** Straight up at a place on pad axes: only near the pad is that its y axis. */
export const upAt = (place: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 =>
  out.set(place.x, place.y + EARTH_RADIUS_M, place.z).normalize();

export const heightAt = (place: THREE.Vector3): number => Math.hypot(place.x, place.y + EARTH_RADIUS_M, place.z) - EARTH_RADIUS_M;

/** Share of sea level's air pressure (an even 7.4 km scale height is close enough for the look of a flame). */
export const airPressure = (height: number): number => Math.exp(-Math.max(0, height) / 7400);
