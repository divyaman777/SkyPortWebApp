/** A telescope or antenna that turns about the vertical and tips about a level axis. */

import * as THREE from 'three';

export interface SteerableModel {
  object: THREE.Group;
  /** Turns to an azimuth (0 = north, clockwise) and an elevation above the horizon, in radians. */
  aim(azimuth: number, elevation: number): void;
  height: number;
  radius: number;
}

interface Joints {
  fixed: THREE.Object3D;
  /** Drawn as it stands when it looks north. */
  turning: THREE.Object3D;
  /** Drawn pointing straight up, with the axle at the origin. */
  tipping: THREE.Object3D;
  /** Height of the axle. */
  axis: number;
  height: number;
  radius: number;
}

export function steerable({ fixed, turning, tipping, axis, height, radius }: Joints): SteerableModel {
  const object = new THREE.Group();
  const head = new THREE.Group();
  tipping.position.y = axis;
  head.add(turning, tipping);
  object.add(fixed, head);
  const model: SteerableModel = {
    object, height, radius,
    aim(azimuth, elevation) {
      head.rotation.y = -azimuth;
      tipping.rotation.x = elevation - Math.PI / 2;
    },
  };
  model.aim(0, Math.PI / 2);
  return model;
}
