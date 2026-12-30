/**
 * sensors.ts
 *
 * The phone's gyroscope and compass. An iPhone gives angles from an arbitrary
 * direction and a compass heading beside them; other phones have an event whose
 * angles count from magnetic north already.
 */

import * as THREE from 'three';
import { northFromCompass, SteadyTurn, turnOfPhone, type Tilt } from './phone-pose';

interface IPhoneOrientationEvent extends DeviceOrientationEvent {
  /** Where the top edge points, clockwise from magnetic north. */
  webkitCompassHeading?: number;
  /** How far that may be off, degrees; negative if it is not known at all. */
  webkitCompassAccuracy?: number;
}
type AskingEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Must be called from a tap: an iPhone then asks the visitor. True where nobody has to be asked. */
export async function askForSensors(): Promise<boolean> {
  if (typeof DeviceOrientationEvent === 'undefined') return false;
  const { requestPermission } = DeviceOrientationEvent as AskingEvent;
  if (!requestPermission) return true;
  try {
    return (await requestPermission.call(DeviceOrientationEvent)) === 'granted';
  } catch {
    return false; // not from a tap, or this page is not secure
  }
}

/** Phones and tablets; a laptop has nothing to point with. */
export const canPoint = (): boolean => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const UNSURE = 25; // degrees
const [FIRST, LATER] = [1, 0.02]; // how much of a compass reading to believe

export class PhoneSensors {
  /** The turn of a camera that looks out of the phone's back, on ground axes. Valid once `isMoving`. */
  readonly turn = new THREE.Quaternion();
  isMoving = false;
  /** North is known. */
  hasNorth = false;
  /** The compass itself says that it may be far off. */
  isUnsure = false;
  /** Degrees that the visitor has corrected by hand, clockwise. */
  correction = 0;
  private readonly north = new SteadyTurn();
  private hasAbsoluteEvent = false;

  /** @param declination how far magnetic north lies east of true north here */
  constructor(public declination: number) {
    window.addEventListener('deviceorientationabsolute', this.onAbsolute as EventListener);
    window.addEventListener('deviceorientation', this.onRelative);
  }

  private readonly onAbsolute = (event: DeviceOrientationEvent) => {
    if (event.alpha === null || event.beta === null || event.gamma === null) return;
    this.hasAbsoluteEvent = true;
    this.hasNorth = true;
    this.apply(event as Tilt, -this.declination);
  };

  private readonly onRelative = (event: IPhoneOrientationEvent) => {
    const { alpha, beta, gamma, absolute, webkitCompassHeading: heading, webkitCompassAccuracy: accuracy = 0 } = event;
    if (this.hasAbsoluteEvent || alpha === null || beta === null || gamma === null) return;
    if (typeof heading === 'number') {
      this.isUnsure = accuracy < 0 || accuracy > UNSURE;
      const north = accuracy < 0 ? null : northFromCompass({ alpha, beta }, heading, this.declination);
      if (north !== null) this.north.add(north, this.hasNorth ? LATER : FIRST);
      this.hasNorth ||= north !== null;
    } else if (absolute) {
      this.north.add(-this.declination, FIRST);
      this.hasNorth = true;
    }
    this.apply({ alpha, beta, gamma }, this.north.value ?? 0);
  };

  private apply({ alpha, beta, gamma }: Tilt, north: number): void {
    const screenAngle = window.screen.orientation?.angle ?? Number((window as { orientation?: number }).orientation ?? 0);
    turnOfPhone({ alpha: alpha + north - this.correction, beta, gamma }, screenAngle, this.turn);
    this.isMoving = true;
  }

  close(): void {
    window.removeEventListener('deviceorientationabsolute', this.onAbsolute as EventListener);
    window.removeEventListener('deviceorientation', this.onRelative);
  }
}

/** Keeps the screen on: nobody touches it while pointing. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let isOver = false;
  const ask = () => {
    if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(
      given => { if (isOver) void given.release(); else lock = given; },
      () => {}, // a nearly empty battery, for example
    );
  };
  ask();
  document.addEventListener('visibilitychange', ask); // it is lost whenever the page is hidden
  return () => {
    isOver = true;
    document.removeEventListener('visibilitychange', ask);
    void lock?.release();
  };
}
