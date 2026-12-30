/** Where on the screen a direction is seen, in the pixels of a page. */

import * as THREE from 'three';

export interface Spot { x: number; y: number }

export class Eyepiece {
  width = 1;
  height = 1;
  /** Pixels for a slope of 1: a small angle covers about this many pixels per radian. */
  focal = 1;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly back = new THREE.Vector3();

  /** @param lens from the bottom to the top of the screen, degrees */
  set(turn: THREE.Quaternion, lens: number, width: number, height: number): void {
    Object.assign(this, { width, height, focal: height / 2 / Math.tan(THREE.MathUtils.degToRad(lens / 2)) });
    this.right.set(1, 0, 0).applyQuaternion(turn);
    this.up.set(0, 1, 0).applyQuaternion(turn);
    this.back.set(0, 0, 1).applyQuaternion(turn);
  }

  /** The same eyepiece for directions on other axes, which `toGround` turns into ground axes. */
  on(toGround: THREE.Matrix4, out = new Eyepiece()): Eyepiece {
    Object.assign(out, { width: this.width, height: this.height, focal: this.focal });
    const back = inverse.copy(toGround).transpose(); // it only turns
    out.right.copy(this.right).applyMatrix4(back);
    out.up.copy(this.up).applyMatrix4(back);
    out.back.copy(this.back).applyMatrix4(back);
    return out;
  }

  /** False for what lies behind the eye, or so far aside that it cannot be drawn. */
  place(direction: THREE.Vector3, out: Spot): boolean {
    const depth = -direction.dot(this.back);
    if (depth < 0.12) return false;
    out.x = this.width / 2 + (this.focal * direction.dot(this.right)) / depth;
    out.y = this.height / 2 - (this.focal * direction.dot(this.up)) / depth;
    return true;
  }

  /** @param margin pixels beyond the edge that still count */
  holds({ x, y }: Spot, margin = 0): boolean {
    return x > -margin && x < this.width + margin && y > -margin && y < this.height + margin;
  }

  /** Between the middle of the screen and a direction, degrees. */
  awayFrom(direction: THREE.Vector3): number {
    return THREE.MathUtils.radToDeg(Math.acos(Math.min(1, Math.max(-1, -direction.dot(this.back)))));
  }

  /** Which way the zenith lies on the screen at a direction, in radians for `CanvasRenderingContext2D.rotate`. */
  leanAt(direction: THREE.Vector3): number {
    zenith.set(0, 1, 0).addScaledVector(direction, -direction.y);
    return Math.atan2(zenith.dot(this.right), zenith.dot(this.up));
  }
}
const inverse = new THREE.Matrix4();
const zenith = new THREE.Vector3();
