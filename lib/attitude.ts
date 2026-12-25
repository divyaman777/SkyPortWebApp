/**
 * attitude.ts
 *
 * Which way spacecraft point. Every model is built with the same body axes:
 *   +X forward (velocity, or the telescope's boresight)
 *   -Y nadir (instruments), +Y zenith
 *   +Z completes the right-handed set
 */

import * as THREE from 'three';
import { eciToSceneAxes, type StateVector, type Vec3 } from './frames';

export type AttitudeMode =
  | 'earth-pointing' // ISS, weather and imaging satellites
  | 'star-pointing' // Hubble: fixed on a target, solar arrays kept sunward
  | 'sun-shielded' // JWST: sunshield always between the Sun and the telescope
  | 'sun-pointing' // solar observatories: +Y stares at the Sun
  | 'spinning' // field and particle probes: turning about the ecliptic's pole
  | 'tumbling'; // passive CubeSats

/** Hubble Ultra Deep Field: RA 53.16 deg, Dec -27.79 deg. */
const HUBBLE_TARGET = new THREE.Vector3(...eciToSceneAxes([0.5304, 0.7081, -0.4662])).normalize();
const TUMBLE_PERIOD_S = 240;
const SPIN_PERIOD_S = 20;
/** The ecliptic's north pole: 23.44 deg from the equator's. */
const ECLIPTIC_POLE = new THREE.Vector3(...eciToSceneAxes([0, -0.3978, 0.9175]));

const turnAt = (date: Date, periodSeconds: number): number =>
  (((date.getTime() / 1000) % periodSeconds) / periodSeconds) * 2 * Math.PI;

const forward = new THREE.Vector3();
const up = new THREE.Vector3();
const right = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Build a rotation from an exact `up` and an approximate `forward`. */
function fromUpAndForward(out: THREE.Quaternion): THREE.Quaternion {
  right.crossVectors(forward, up).normalize();
  forward.crossVectors(up, right).normalize();
  return out.setFromRotationMatrix(basis.makeBasis(forward, up, right));
}

export function earthPointing(state: StateVector, out: THREE.Quaternion): THREE.Quaternion {
  up.set(...eciToSceneAxes(state.r)).normalize();
  forward.set(...eciToSceneAxes(state.v));
  return fromUpAndForward(out);
}

/**
 * @param sun unit vector to the Sun, scene axes
 */
export function computeAttitude(
  mode: AttitudeMode,
  state: StateVector,
  sun: THREE.Vector3,
  date: Date,
  out: THREE.Quaternion,
): THREE.Quaternion {
  switch (mode) {
    case 'earth-pointing':
      return earthPointing(state, out);

    case 'star-pointing':
      // Boresight on the target; roll so the arrays (+Y) face the Sun
      right.crossVectors(HUBBLE_TARGET, sun).normalize();
      up.crossVectors(right, HUBBLE_TARGET).normalize();
      forward.copy(HUBBLE_TARGET);
      return fromUpAndForward(out);

    case 'sun-shielded':
      // The shield is the -Y face; the telescope looks along the ecliptic
      up.copy(sun).negate();
      forward.set(0, 1, 0).cross(up);
      return fromUpAndForward(out);

    case 'sun-pointing':
      up.copy(sun);
      forward.set(0, 1, 0).cross(up);
      return fromUpAndForward(out);

    case 'spinning': {
      const angle = turnAt(date, SPIN_PERIOD_S);
      up.copy(ECLIPTIC_POLE);
      forward.set(1, 0, 0).applyAxisAngle(up, angle);
      return fromUpAndForward(out);
    }

    case 'tumbling':
      return out.setFromAxisAngle(up.set(0.36, 0.8, 0.48), turnAt(date, TUMBLE_PERIOD_S));
  }
}

/**
 * Rotation about a solar array's axis that turns its lit face (+Y) as close
 * to the Sun as that single hinge allows.
 * @param sun direction to the Sun in the hinge's parent frame
 */
export function sunTrackingAngle(axis: 'x' | 'z', sun: { x: number; y: number; z: number }): number {
  return axis === 'z' ? Math.atan2(-sun.x, sun.y) : Math.atan2(sun.z, sun.y);
}

/** Tidally locked Moon: IAU pole and prime meridian, so libration is included. */
export function moonOrientation(
  pole: Vec3,
  primeMeridian: Vec3,
  out: THREE.Quaternion,
): THREE.Quaternion {
  up.set(...eciToSceneAxes(pole)).normalize();
  forward.set(...eciToSceneAxes(primeMeridian));
  return fromUpAndForward(out);
}
