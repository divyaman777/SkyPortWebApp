/**
 * The way from the view through the telescope to a view from close by.
 *
 * Both show the same: far away through a narrow lens, or near through a wide
 * one. So the camera flies in while the lens opens, and the nebula stays as
 * large as it was; only its depth comes out. Lengths are in half photo widths.
 */

import * as THREE from 'three';
import { photoHalfSize, type DeepSkyObject } from '@/lib/solar/deep-sky';
import { getView } from '@/lib/view-store';

const FLIGHT_SECONDS = 4;
const EASE_PER_SECOND = 7;
const DRIFT_PER_SECOND = 0.055; // radians, until somebody takes over
const STEEPEST = 1.45;
const TURN_PER_PIXEL = 0.0052;
const [CLOSEST, FARTHEST] = [0.12, 5]; // × the distance that shows all of it
const ROOM = 1.12; // around it
const ASIDE = 0.6; // without motion, start where the depth can be seen

const ease = (k: number) => k * k * k * (k * (6 * k - 15) + 10);

export const flight = {
  /** 0 = through the telescope, 1 = there. */
  share: 0,
  /** The object's middle, as seen from the camera, in scene axes. */
  centre: new THREE.Vector3(),
  /** From the object's axes (right, up, towards Earth) to scene axes. */
  axes: new THREE.Quaternion(),
  /** The camera's distance, and Earth's. */
  distance: 1,
  earthDistance: 1,
  /** Set by the scene once the object can be drawn in 3D. */
  isReady: false,
};

interface Pose { azimuth: number; elevation: number; zoom: number }
const AT_EARTH: Pose = { azimuth: 0, elevation: 0, zoom: 1 };

const orbit = new THREE.Quaternion();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');

export class Flight {
  private elapsed = 0;
  private isDrifting = true;
  private readonly wanted: Pose = { ...AT_EARTH };
  private readonly current: Pose = { ...AT_EARTH };

  reset(): void {
    this.elapsed = 0;
    this.isDrifting = true;
    Object.assign(this.wanted, AT_EARTH);
    Object.assign(this.current, AT_EARTH);
    flight.share = 0;
  }

  drag(dx: number, dy: number): void {
    this.isDrifting = false;
    this.wanted.azimuth -= dx * TURN_PER_PIXEL;
    this.wanted.elevation = THREE.MathUtils.clamp(this.wanted.elevation + dy * TURN_PER_PIXEL, -STEEPEST, STEEPEST);
  }

  zoom(factor: number): void {
    this.wanted.zoom = THREE.MathUtils.clamp(this.wanted.zoom * factor, CLOSEST, FARTHEST);
  }

  /**
   * @param aim      the telescope's direction
   * @param tangent  half the telescope's view, and `wide` half the usual one
   * @returns the tangent to use; turns the camera
   */
  update(camera: THREE.PerspectiveCamera, object: DeepSkyObject, aim: THREE.Quaternion, tangent: number, wide: number, isWanted: boolean, step: number): number {
    const { reducedMotion } = getView();
    const goes = isWanted && flight.isReady;
    this.elapsed = THREE.MathUtils.clamp(this.elapsed + (goes ? step : -step * 1.4), 0, FLIGHT_SECONDS);
    if (reducedMotion) this.elapsed = goes ? FLIGHT_SECONDS : 0;
    const share = ease(this.elapsed / FLIGHT_SECONDS);

    if (!goes) {
      // Home by the shorter way
      this.wanted.azimuth = Math.round(this.current.azimuth / (2 * Math.PI)) * 2 * Math.PI;
      Object.assign(this.wanted, { elevation: 0, zoom: 1 });
    } else if (this.isDrifting) {
      this.wanted.azimuth = reducedMotion ? ASIDE : this.wanted.azimuth + DRIFT_PER_SECOND * step * share;
    }
    const blend = reducedMotion ? 1 : 1 - Math.exp(-EASE_PER_SECOND * step);
    for (const key of ['azimuth', 'elevation', 'zoom'] as const) this.current[key] += (this.wanted[key] - this.current[key]) * blend;

    const [halfWidth] = photoHalfSize(object);
    flight.share = share;
    flight.earthDistance = 1 / halfWidth;
    flight.axes.copy(aim);
    if (share === 0) return tangent;

    const opened = Math.exp(THREE.MathUtils.lerp(Math.log(tangent), Math.log(wide), share));
    const seen = tangent * flight.earthDistance; // half the height in view, at the object
    const all = Math.max(object.height / object.width, 1 / camera.aspect) * ROOM;
    flight.distance = THREE.MathUtils.lerp(seen, all * this.current.zoom, share) / opened;

    orbit.setFromEuler(angles.set(-this.current.elevation * share, this.current.azimuth * share, 0));
    camera.quaternion.copy(aim).multiply(orbit);
    flight.centre.set(0, 0, -flight.distance).applyQuaternion(camera.quaternion);
    return opened;
  }
}
