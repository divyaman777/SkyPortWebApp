/**
 * head-tracker.ts
 *
 * Where the head points, from the phone in front of it. The gyroscope alone is
 * used, never the compass: that one jumps near the magnets of a viewer, and
 * nobody needs to know where north is. A picture takes a moment to reach the
 * screen, so this tells where the head will be by then.
 */

import * as THREE from 'three';
import { turnOfPhone, type Tilt } from '../point/phone-pose';

/** From asking for the turn until its picture is seen. */
const LEAD_SECONDS = 0.03;
/** Never farther ahead than this, or a sudden stop looks like a bounce. */
const MOST_AHEAD = 0.05;
/** Radians a second. A head at rest trembles: guessing ahead would only make that larger. */
const [AT_REST, MOVING] = [0.12, 0.5];
const BELIEF = 0.45; // in each new reading of the speed

const [change, axis] = [new THREE.Quaternion(), new THREE.Vector3()];

export class HeadTurn {
  private readonly last = new THREE.Quaternion();
  /** Axis times radians a second, on the axes of the head. */
  private readonly speed = new THREE.Vector3();
  private lastAt: number | null = null;

  get isKnown(): boolean { return this.lastAt !== null; }

  /** @param at seconds */
  add(turn: THREE.Quaternion, at: number): void {
    const since = this.lastAt === null ? 0 : at - this.lastAt;
    if (since > 0.001 && since < 0.2) {
      change.copy(this.last).invert().multiply(turn);
      if (change.w < 0) change.set(-change.x, -change.y, -change.z, -change.w);
      const half = Math.acos(Math.min(1, change.w));
      axis.set(change.x, change.y, change.z);
      if (half > 1e-6) axis.multiplyScalar((2 * half) / Math.sin(half) / since);
      else axis.set(0, 0, 0);
      this.speed.lerp(axis, BELIEF);
    } else if (since !== 0) {
      this.speed.set(0, 0, 0);
    }
    this.last.copy(turn);
    this.lastAt = at;
  }

  /** The turn that the head will have when a picture that is begun now is seen. */
  at(now: number, out: THREE.Quaternion): THREE.Quaternion {
    out.copy(this.last);
    if (this.lastAt === null) return out;
    const pace = this.speed.length();
    const ahead = Math.min(MOST_AHEAD, Math.max(0, now - this.lastAt) + LEAD_SECONDS) * THREE.MathUtils.smoothstep(pace, AT_REST, MOVING);
    if (ahead * pace < 1e-6) return out;
    return out.multiply(change.setFromAxisAngle(axis.copy(this.speed).divideScalar(pace), pace * ahead));
  }
}

/** Radians to the left of straight ahead, for a camera that may also look up, down or be tilted. */
export function headingOf(turn: THREE.Quaternion): number {
  axis.set(0, 0, -1).applyQuaternion(turn);
  // Straight up or down, the top of the picture tells where the front is
  if (Math.hypot(axis.x, axis.z) < 0.35) {
    const looksUp = axis.y > 0;
    axis.set(0, looksUp ? -1 : 1, 0).applyQuaternion(turn);
  }
  return Math.atan2(-axis.x, -axis.z);
}

const UP = new THREE.Vector3(0, 1, 0);

export class HeadTracker {
  private readonly turn = new HeadTurn();
  private readonly reading = new THREE.Quaternion();
  private readonly toFront = new THREE.Quaternion();
  private hasOwnAngles = false;

  constructor() {
    window.addEventListener('deviceorientation', this.onTurn);
    window.addEventListener('deviceorientationabsolute', this.onTurn as EventListener);
  }

  /** The phone has told how it is held. */
  get isAlive(): boolean { return this.turn.isKnown; }

  private readonly onTurn = (event: DeviceOrientationEvent) => {
    const { alpha, beta, gamma, type } = event;
    if (alpha === null || beta === null || gamma === null) return;
    // The compass's angles only count on a phone that gives no others
    if (type === 'deviceorientation') this.hasOwnAngles = true;
    else if (this.hasOwnAngles) return;
    const screenAngle = window.screen.orientation?.angle ?? Number((window as { orientation?: number }).orientation ?? 0);
    this.turn.add(turnOfPhone({ alpha, beta, gamma } as Tilt, screenAngle, this.reading), event.timeStamp / 1000);
  };

  /** Straight ahead is now where the head points, level with the horizon. */
  recentre(): void {
    this.toFront.setFromAxisAngle(UP, -headingOf(this.turn.at(performance.now() / 1000, this.reading)));
  }

  /** The turn of the head from straight ahead. */
  now(out: THREE.Quaternion): THREE.Quaternion {
    return this.turn.at(performance.now() / 1000, out).premultiply(this.toFront);
  }

  close(): void {
    window.removeEventListener('deviceorientation', this.onTurn);
    window.removeEventListener('deviceorientationabsolute', this.onTurn as EventListener);
  }
}
