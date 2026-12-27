/** From which side a site is seen on arrival. */

import * as THREE from 'three';

const [SHOULDER, FAR_SHOULDER] = [0.75, 1.3]; // turns away from the Sun, radians; the far one flattens the shadows
const WORTH_TURNING = 0.1; // share of the view; less is only a strut in front

/**
 * With the Sun over one shoulder, so that shadows model the shape: the one nearer the north-south
 * line, because most launch pads have their boosters and towers set out across it. Another side
 * where things in front hide less from there.
 */
export function arrivalAzimuth(sunAzimuth: number, hiddenFrom: (azimuth: number) => number): number {
  const alongMeridian = (angle: number) => Math.abs(Math.cos(angle));
  const sides = [SHOULDER, FAR_SHOULDER].flatMap(turn =>
    [sunAzimuth + turn, sunAzimuth - turn].sort((a, b) => alongMeridian(b) - alongMeridian(a)));
  const views = sides.map(azimuth => ({ azimuth, hidden: hiddenFrom(azimuth) }));
  return views.reduce((best, view) => (view.hidden < best.hidden - WORTH_TURNING ? view : best)).azimuth;
}

/** `position` is where its engines stand. */
export interface StandingRocket { position: THREE.Vector3; height: number }

const LOOKED_AT = [0.2, 0.4, 0.6, 0.8].flatMap(up => [[up, -1.5], [up, 1.5]]); // share of the height, metres aside
const UP = new THREE.Vector3(0, 1, 0);

/** Share of a rocket, 0 to 1, that the tower beside it and the like hide. Follows real sight lines through their steelwork. */
export function hiddenRocketShare({ position, height }: StandingRocket, eye: THREE.Vector3, structures: THREE.Object3D[]): number {
  structures.forEach(structure => structure.updateMatrixWorld(true));
  const sideways = eye.clone().sub(position).cross(UP).normalize();
  const hidden = LOOKED_AT.filter(([up, aside]) => {
    const spot = position.clone().addScaledVector(sideways, aside).addScaledVector(UP, up * height);
    const sight = eye.clone().sub(spot);
    return new THREE.Raycaster(spot, sight.clone().normalize(), 0, sight.length()).intersectObjects(structures).length > 0;
  });
  return hidden.length / LOOKED_AT.length;
}
