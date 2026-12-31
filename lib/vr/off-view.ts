/** Where something is that a visitor does not have in view: they may be looking the other way. */

import * as THREE from 'three';

export interface OffView {
  /** Radians from the middle of the view. */
  angle: number;
  /** Which way to turn: radians from the right, counted to the top. */
  way: number;
}

const local = new THREE.Vector3();
const back = new THREE.Quaternion();

export function offView({ eye, target, turn }: { eye: THREE.Vector3; target: THREE.Vector3; turn: THREE.Quaternion }): OffView {
  local.copy(target).sub(eye).applyQuaternion(back.copy(turn).invert());
  return { angle: Math.atan2(Math.hypot(local.x, local.y), -local.z), way: Math.atan2(local.y, local.x) };
}

/** Radians: beyond this nobody sees it without turning the head. */
export const OUT_OF_SIGHT = (36 * Math.PI) / 180;
