/**
 * Soyuz-2: four tapered boosters lean against a core that is widest where they
 * end. Sizes are the published ones (rockets.json); lean, tail sections and
 * colours after photographs of the launch of GLONASS-K2 No. 13 from Plesetsk
 * and of the rollouts for the space station (NHQ202409080028).
 */

import * as THREE from 'three';
import { addEngines } from './engines';
import { around, spread, type Kit, type Profile } from './kit';
import { FLAGS } from './logos';
import { addDuct, addFin, addHeatShield, addJoint, addStrut, FINISHES } from './parts';
import { addBody, addFairing, radiusAt, type Bench } from './stack';

const BOOSTER = { length: 19.6, radius: 1.34, base: 0.6, axis: 2.62, tipAxis: 1.72 };
/** Outlines of the parts of a booster: its engine bay, fuel tank, oxygen tank and pointed end. */
const PARTS: readonly (readonly [keyof typeof FINISHES, Profile])[] = [
  ['orange', [[1.34, 0.4], [1.34, 2.5]]],
  ['silver', [[1.34, 2.5], [1.22, 6.8]]],
  ['grey', [[1.22, 6.8], [0.62, 17.2], [0.3, 19], [0.12, 19.45], [0, 19.6]]],
];

function addBooster(kit: Kit): void {
  for (const [paint, outline] of PARTS) kit.revolve(...FINISHES[paint], outline, { segments: 64 });
  for (const [radius, height] of [[1.34, 2.5], [1.22, 6.8], [0.93, 11.8], [0.62, 17.2]]) addJoint(kit, radius, height, FINISHES.grey[1], 64);
  addHeatShield(kit, BOOSTER.radius, 0.4, spread(4, 45).map(heading => ({ place: around(0.52, heading), radius: 0.24 })));
  addEngines(kit, [{ engine: 'rd-107a', count: 1 }], 0);
  for (const heading of [-24, 24]) kit.at(around(1.08, heading), 0, () => addEngines(kit, [{ engine: 'rd-107-steering', count: 1 }], 0));
  // The rudder, moved by air alone
  addFin(kit, FINISHES.orange, 0, BOOSTER.radius, 0.5, { root: 1.5, tip: 0.45, span: 1.15, sweep: 1.05, thickness: 0.1 });
  for (const heading of [58, -58]) addDuct(kit, FINISHES.silver, heading, 1.27, 2.7, 6.6, 0.3, 0.1);
}

export function buildSoyuz(bench: Bench): void {
  const { kit, marks, levels } = bench;
  addBody(bench);
  addFairing(bench);
  const lean = Math.atan2(BOOSTER.axis - BOOSTER.tipAxis, BOOSTER.length);
  for (const heading of spread(4, 45)) {
    const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading)).setPosition(...around(BOOSTER.axis, heading, BOOSTER.base - 0.6));
    kit.within(place, () => kit.within(new THREE.Matrix4().makeRotationX(-lean), () => addBooster(kit)));
    // Rods at the foot; at its tip a ball sits in a socket of the core
    for (const side of [-1, 1]) addStrut(kit, '#8a9196', around(1.05, heading + side * 34, 3), around(BOOSTER.axis - 0.9, heading + side * 16, 3), 0.06);
    kit.box('riveted', '#8a9196', around(radiusAt(levels, 19.3, 1.5) + 0.08, heading, 19.5), [0.4, 0.9, 0.3], heading);
  }
  for (const heading of [0, 180]) {
    addDuct(kit, FINISHES.grey, heading, 1.32, 21, 26.4, 0.34, 0.12);
    marks.place('flag', FLAGS.ru, [1.5, 1], { radius: 2.055, heading, base: 41.2 });
  }
}
