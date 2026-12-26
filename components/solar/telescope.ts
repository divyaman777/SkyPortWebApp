/**
 * Turns the camera from the worlds to something in the deep sky and narrows its
 * view, as a telescope does. The camera does not move: nebulae and galaxies are
 * so far away that they look the same from anywhere in the solar system.
 */

import * as THREE from 'three';
import { shapeOf } from '@/lib/solar/clouds';
import { getDeepSkyObject, photoAxes, photoHalfSize, type DeepSkyObject } from '@/lib/solar/deep-sky';
import { getSolarView } from '@/lib/solar/solar-store';
import { getView } from '@/lib/view-store';
import { Flight, flight } from './deep-sky-3d/flight';
import { SKY_TURN } from './solar-frame';

/** The usual view, degrees from bottom to top. */
export const WIDE_FOV = 45;

const TURN_SECONDS = 2.6;
const FIT = 0.95; // share of the view that the photo fills
const [CLOSEST, WIDEST] = [0.25, 12]; // × the fitted view
const EASE_PER_SECOND = 9;
const [BLUR_BELOW_FOV, SHARP_ABOVE_FOV] = [3, 14];
const MOST_WIDENING = 1.2; // the view opens up on the way, so that the stars do not rush by

const halfTangent = (fov: number) => Math.tan(THREE.MathUtils.degToRad(fov / 2));
const fovOf = (tangent: number) => THREE.MathUtils.radToDeg(2 * Math.atan(tangent));
const ease = (k: number) => k * k * k * (k * (6 * k - 15) + 10);

export const telescope = {
  /** How far the camera has turned to the deep sky: 0 = the worlds, 1 = the telescope. */
  share: 0,
  /** 1 in a wide view. Falls to 0 in a narrow one, where pictures of the whole sky are only a blur. */
  wideness: 1,
  /** How far the photo it is turned to has appeared, 0 to 1. */
  photoShown: 0,
  /** 1 while the camera is near a nebula, far away from here. */
  away: 0,
};

function photoRotation(object: DeepSkyObject): THREE.Quaternion {
  const [towards, right, up] = (({ towards: t, right: r, up: u }) => [t, r, u])(photoAxes(object))
    .map(axis => new THREE.Vector3(...axis).applyQuaternion(SKY_TURN));
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, towards.negate()));
}

const WHOLE_PHOTO = { zoom: 1, x: 0, y: 0 };
const nudge = new THREE.Quaternion();
const nudgeAngles = new THREE.Euler();

export class Telescope {
  private id: string | null = null;
  private elapsed = TURN_SECONDS;
  private readonly start = { rotation: new THREE.Quaternion(), tangent: halfTangent(WIDE_FOV), share: 0 };
  private readonly last = { rotation: new THREE.Quaternion(), tangent: halfTangent(WIDE_FOV) };
  private readonly aim = new THREE.Quaternion();
  /** Set by the visitor: zoom, and how far from the centre, as shares of the photo. */
  private readonly wanted = { zoom: 1, x: 0, y: 0 };
  private readonly current = { zoom: 1, x: 0, y: 0 };
  private readonly flight = new Flight();

  get isOn(): boolean {
    return this.id !== null;
  }

  zoom(factor: number): void {
    if (flight.share > 0) { this.flight.zoom(factor); return; }
    this.wanted.zoom = THREE.MathUtils.clamp(this.wanted.zoom * factor, CLOSEST, WIDEST);
  }

  /** Drags the sky by this many pixels of a view this high. */
  drag(dx: number, dy: number, viewHeight: number): void {
    const object = this.id && getDeepSkyObject(this.id);
    if (!object) return;
    if (flight.share > 0) { this.flight.drag(dx, dy); return; }
    const [halfWidth, halfHeight] = photoHalfSize(object);
    const perPixel = (2 * this.last.tangent) / viewHeight;
    this.wanted.x = THREE.MathUtils.clamp(this.wanted.x - (dx * perPixel) / halfWidth, -1, 1);
    this.wanted.y = THREE.MathUtils.clamp(this.wanted.y + (dy * perPixel) / halfHeight, -1, 1);
  }

  /** Call once the camera has been set for the worlds; changes it if the telescope is in use. */
  update(camera: THREE.PerspectiveCamera, step: number): void {
    const { deepSkyId, deepSkyFrom } = getSolarView();
    if (deepSkyId !== this.id) this.turnTo(deepSkyId);
    this.elapsed += step;
    const k = getView().reducedMotion ? 1 : ease(Math.min(1, this.elapsed / TURN_SECONDS));
    telescope.share = THREE.MathUtils.lerp(this.start.share, this.id ? 1 : 0, k);

    let goalTangent = halfTangent(WIDE_FOV);
    const object = this.id && getDeepSkyObject(this.id);
    const goal = nudge.copy(camera.quaternion);
    if (object) {
      const blend = getView().reducedMotion ? 1 : 1 - Math.exp(-EASE_PER_SECOND * step);
      for (const key of ['zoom', 'x', 'y'] as const) this.current[key] += (this.wanted[key] - this.current[key]) * blend;
      const [halfWidth, halfHeight] = photoHalfSize(object);
      goalTangent = Math.min(halfTangent(WIDE_FOV), (Math.max(halfHeight, halfWidth / camera.aspect) / FIT) * this.current.zoom);
      nudgeAngles.set(Math.atan(this.current.y * halfHeight), -Math.atan(this.current.x * halfWidth), 0);
      goal.setFromEuler(nudgeAngles).premultiply(this.aim);
    }

    const { rotation, tangent } = this.last;
    rotation.slerpQuaternions(this.start.rotation, goal, k);
    const angle = this.start.rotation.angleTo(goal);
    const widening = Math.min(MOST_WIDENING, angle) * Math.sin(Math.PI * k);
    this.last.tangent = k >= 1 ? goalTangent : Math.min(
      halfTangent(WIDE_FOV),
      Math.exp(THREE.MathUtils.lerp(Math.log(this.start.tangent), Math.log(goalTangent), k) + widening),
    );
    camera.quaternion.copy(rotation);
    if (object && shapeOf(object.id)) {
      const isThere = k >= 1 && telescope.photoShown >= 1;
      if (flight.share > 0) Object.assign(this.wanted, WHOLE_PHOTO);
      this.last.tangent = this.flight.update(camera, object, goal, this.last.tangent, halfTangent(WIDE_FOV), isThere && deepSkyFrom === 'nearby', step);
      rotation.copy(camera.quaternion);
    }
    if (this.last.tangent !== tangent) {
      camera.fov = fovOf(this.last.tangent);
      camera.updateProjectionMatrix();
    }
    telescope.away = THREE.MathUtils.smoothstep(flight.share, 0, 0.02) * telescope.share;
    // Close to a nebula the sky is not the one seen from here
    telescope.wideness = object && flight.share > 0 ? 0 : THREE.MathUtils.smoothstep(camera.fov, BLUR_BELOW_FOV, SHARP_ABOVE_FOV);
  }

  private turnTo(id: string | null): void {
    this.id = id;
    this.elapsed = 0;
    this.start.rotation.copy(this.last.rotation);
    this.start.tangent = this.last.tangent;
    this.start.share = telescope.share;
    Object.assign(this.wanted, WHOLE_PHOTO);
    Object.assign(this.current, WHOLE_PHOTO);
    const object = id && getDeepSkyObject(id);
    if (!object) return; // what was there stays in space while the camera turns away
    this.aim.copy(photoRotation(object));
    this.flight.reset();
  }
}
