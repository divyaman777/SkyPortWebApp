/** Solid things the camera must not end up inside of, as upright cylinders. */

import * as THREE from 'three';

export interface Obstacle { x: number; z: number; radius: number; bottom: number; top: number }

const obstacles = new Set<Obstacle>();
const GAP_M = 1.5;

export function addObstacle(obstacle: Obstacle): () => void {
  obstacles.add(obstacle);
  return () => void obstacles.delete(obstacle);
}

/** The cylinder around an object where it stands. `share` of its half width counts as solid. */
export function obstacleOf(object: THREE.Object3D, share = 1): Obstacle {
  const { min, max } = new THREE.Box3().setFromObject(object);
  return { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2, radius: (Math.max(max.x - min.x, max.z - min.z) / 2) * share, bottom: min.y, top: max.y };
}

const SIGHT_STEPS = 32;
const WIDER_THAN_SOLID = 2.2; // a dish hides more than the part of it that is solid
const LOOKED_AT = [[0, 0], [-0.7, 0], [0.7, 0], [0, 0.6]]; // spots of the view, sideways and up, in shares of its radius

/** Share of a view, 0 to 1, that things in front of it hide. */
export function hiddenShare(target: THREE.Vector3, radius: number, eye: THREE.Vector3, things: readonly Obstacle[]): number {
  const sideways = new THREE.Vector3(eye.z - target.z, 0, target.x - eye.x).normalize();
  const others = things.filter(({ x, z }) => Math.hypot(x - target.x, z - target.z) > radius);
  const hidden = LOOKED_AT.filter(([aside, up]) => {
    const spot = target.clone().addScaledVector(sideways, aside * radius);
    spot.y += up * radius;
    return isSightBlocked(spot, eye, others);
  });
  return hidden.length / LOOKED_AT.length;
}

/** Whether something hides `target` from `eye`. What the target itself is part of does not count. */
export function isSightBlocked(target: THREE.Vector3, eye: THREE.Vector3, things: readonly Obstacle[]): boolean {
  const holds = ({ x, z, radius, bottom, top }: Obstacle, point: THREE.Vector3) =>
    point.y > bottom && point.y < top + radius && Math.hypot(point.x - x, point.z - z) < radius * WIDER_THAN_SOLID;
  const others = things.filter(thing => !holds(thing, target));
  const point = new THREE.Vector3();
  for (let k = 1; k <= SIGHT_STEPS; k++) {
    point.lerpVectors(target, eye, k / SIGHT_STEPS);
    if (others.some(thing => holds(thing, point))) return true;
  }
  return false;
}

/** Moves a point that is inside of something out of it, the shorter way: sideways or over the top. */
export function keepOutside(point: THREE.Vector3): void {
  for (const { x, z, radius, bottom, top } of obstacles) {
    if (point.y > top + GAP_M || point.y < bottom - GAP_M) continue;
    const [dx, dz] = [point.x - x, point.z - z];
    const away = Math.hypot(dx, dz);
    const sideways = radius + GAP_M - away;
    if (sideways <= 0) continue;
    if (away < 1e-3 || top + GAP_M - point.y < sideways) point.y = top + GAP_M;
    else {
      point.x += (dx / away) * sideways;
      point.z += (dz / away) * sideways;
    }
  }
}
