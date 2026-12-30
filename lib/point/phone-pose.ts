/**
 * phone-pose.ts
 *
 * From what a phone says about its own position to where its back points.
 *
 * "Ground axes" here: x east, y up, z south, so that a camera which has not been
 * turned looks north along the horizon. A phone's own axes are those of a camera:
 * x to the right of its screen, y to the top of it, z out of it towards the eye.
 */

import * as THREE from 'three';

/** Degrees, as in the browser's DeviceOrientationEvent. */
export interface Tilt { alpha: number; beta: number; gamma: number }

const radians = THREE.MathUtils.degToRad;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** The browser counts from x east, y north, z up. */
const FROM_EVENT_AXES = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
const step = new THREE.Quaternion();

/**
 * The turn of a camera that looks out of the back of the phone.
 * @param screenAngle how far the picture on the screen is turned, 0 when held upright
 */
export function turnOfPhone({ alpha, beta, gamma }: Tilt, screenAngle: number, out = new THREE.Quaternion()): THREE.Quaternion {
  return out.copy(FROM_EVENT_AXES)
    .multiply(step.setFromAxisAngle(Z, radians(alpha)))
    .multiply(step.setFromAxisAngle(X, radians(beta)))
    .multiply(step.setFromAxisAngle(Y, radians(gamma)))
    .multiply(step.setFromAxisAngle(Z, radians(-screenAngle)));
}

/** The shortest way round, -180 to 180. */
export const shortestTurn = (degrees: number): number => ((((degrees + 180) % 360) + 360) % 360) - 180;

/**
 * An iPhone's angles start from any direction, and its compass is a number beside
 * them: where the top edge points, from magnetic north. This tells how far to turn
 * `alpha` so that it counts from true north.
 *
 * Null when the phone stands upright or beyond: its top edge then points at the
 * sky, and says nothing about north. Between such moments the gyroscope holds on
 * to the last answer.
 */
export function northFromCompass({ alpha, beta }: Pick<Tilt, 'alpha' | 'beta'>, heading: number, declination: number): number | null {
  if (beta < -MOST_TILTED || beta > MOST_TILTED) return null;
  return shortestTurn(-(heading + declination) - alpha);
}
const MOST_TILTED = 62; // degrees from lying flat

/** Follows a value that jitters, and is right at once the first time. */
export class SteadyTurn {
  private degrees: number | null = null;

  /** @param share of the way to go: 1 = believe it all */
  add(degrees: number, share: number): void {
    this.degrees = this.degrees === null ? degrees : shortestTurn(this.degrees + shortestTurn(degrees - this.degrees) * share);
  }

  get value(): number | null {
    return this.degrees;
  }
}

const [CALM_SECONDS, QUICK_SECONDS] = [0.22, 0.05];
const QUICK_FROM = 0.12; // radians behind

/** Turns `shown` towards `wanted`: lazily over small differences, which are mostly a trembling hand, and quickly over large ones. */
export function followTurn(shown: THREE.Quaternion, wanted: THREE.Quaternion, seconds: number): void {
  const behind = shown.angleTo(wanted);
  const patience = THREE.MathUtils.lerp(CALM_SECONDS, QUICK_SECONDS, Math.min(1, behind / QUICK_FROM));
  shown.slerp(wanted, 1 - Math.exp(-seconds / patience));
}

// ─── Directions ──────────────────────────────────────────────

/** A direction in the sky on ground axes. Degrees: azimuth clockwise from north, elevation above the horizon. */
export function towards(azimuth: number, elevation: number, out = new THREE.Vector3()): THREE.Vector3 {
  const [a, e] = [radians(azimuth), radians(elevation)];
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

export function spotOf(direction: THREE.Vector3): { azimuth: number; elevation: number } {
  const { x, y, z } = direction;
  const azimuth = THREE.MathUtils.radToDeg(Math.atan2(x, -z));
  return { azimuth: (azimuth + 360) % 360, elevation: THREE.MathUtils.radToDeg(Math.atan2(y, Math.hypot(x, z))) };
}

/** A camera that looks at this spot with a level horizon: for looking around by hand. */
export function turnTo(azimuth: number, elevation: number, out = new THREE.Quaternion()): THREE.Quaternion {
  return out.setFromAxisAngle(Y, radians(-azimuth)).multiply(step.setFromAxisAngle(X, radians(elevation)));
}

// ─── The lens ────────────────────────────────────────────────

/** What the main camera of most phones sees along the long side of a video, degrees. No web page can ask for it. */
export const VIDEO_LONG_SIDE = 62;
const VIDEO_SHAPE = 16 / 9;

/**
 * The angle from the bottom to the top of the screen at which drawings lie on the
 * camera's picture, which fills the screen and is cut off where it does not fit.
 */
export function lensFor(width: number, height: number, longSide = VIDEO_LONG_SIDE): number {
  const half = Math.tan(radians(longSide / 2));
  const [long, short] = [Math.max(width, height), Math.min(width, height)];
  const shown = Math.min(1, long / short / VIDEO_SHAPE); // a squarer screen cuts off the ends of the video
  const halfLong = half * shown;
  return THREE.MathUtils.radToDeg(2 * Math.atan(height >= width ? halfLong : (halfLong * height) / width));
}
