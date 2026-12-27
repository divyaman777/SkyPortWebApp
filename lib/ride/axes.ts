/**
 * axes.ts
 *
 * The ride crosses places that are drawn on different axes: near Earth, the
 * equator of the date (lib/frames.ts); among the planets, the ecliptic of J2000
 * (lib/solar/ephemeris.ts). The camera's path is worked out on Earth's axes, in
 * km from the Earth's centre, and turned into the others here.
 */

import * as THREE from 'three';
import { eciToSceneAxes, precessionMatrix, type Vec3 } from '@/lib/frames';
import { equatorToEcliptic, positionOf, terrestrialDays } from '@/lib/solar/ephemeris';

const column = (v: Vec3): THREE.Vector3 => new THREE.Vector3(...eciToSceneAxes(v));

/** Turns Earth's scene axes into those of the solar system. */
export function toSolarTurn(date: Date): THREE.Quaternion {
  const m = precessionMatrix(date);
  // The rows of the precession matrix are the axes of the date, seen from J2000
  const [x, y, z] = m.map(row => column(equatorToEcliptic([...row] as Vec3)));
  // Scene axes of the Earth: x, z, -y of its own
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z, y.negate()));
}

/** Where the solar system's worlds are, km from the Earth's centre on Earth's scene axes. */
export class SolarSystemFromEarth {
  readonly days: number;
  readonly earth: Vec3;
  readonly turn: THREE.Quaternion;
  private readonly back: THREE.Quaternion;

  constructor(date: Date) {
    this.days = terrestrialDays(date);
    this.earth = positionOf('earth', this.days)!;
    this.turn = toSolarTurn(date);
    this.back = this.turn.clone().invert();
  }

  /** A direction on ecliptic axes → on Earth's scene axes. */
  direction(v: Vec3): THREE.Vector3 {
    return new THREE.Vector3(...eciToSceneAxes(v)).applyQuaternion(this.back);
  }

  /** A direction on equator axes of J2000, as star catalogues give them. */
  directionFromEquator(v: Vec3): THREE.Vector3 {
    return this.direction(equatorToEcliptic(v));
  }

  position(id: string): THREE.Vector3 {
    const at = positionOf(id, this.days);
    if (!at) throw new Error(`The position of ${id} is not known`);
    return this.direction([at[0] - this.earth[0], at[1] - this.earth[1], at[2] - this.earth[2]]);
  }

  /** A place near the Earth → km from the Sun, on ecliptic axes. */
  toSun(place: THREE.Vector3): Vec3 {
    const { x, y, z } = place.clone().applyQuaternion(this.turn);
    return [this.earth[0] + x, this.earth[1] - z, this.earth[2] + y];
  }
}
