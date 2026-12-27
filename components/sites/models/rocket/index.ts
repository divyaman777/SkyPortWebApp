/** Rockets for the launch pads, built from the published sizes in lib/sites/rocket-shapes.ts. */

import * as THREE from 'three';
import { ROCKET_SHAPES, type RocketDesign } from '@/lib/sites/rocket-shapes';
import { buildFalcon } from './falcon';
import { Kit } from './kit';
import { Markings } from './markings';
import { buildNewGlenn } from './new-glenn';
import { buildSaturn } from './saturn';
import { buildSls } from './sls';
import { buildSoyuz } from './soyuz';
import { buildStarship } from './starship';
import { addBody, addBoosters, addFairing, addFittings, levelsOf, type Bench } from './stack';

function buildUsual(bench: Bench): void {
  addBody(bench);
  addFairing(bench);
  addBoosters(bench);
  addFittings(bench);
}

/** Rockets with hardware that no other has. */
const DESIGNS: Record<RocketDesign, (bench: Bench) => void> = {
  falcon: buildFalcon, starship: buildStarship, sls: buildSls, saturn: buildSaturn, soyuz: buildSoyuz, 'new-glenn': buildNewGlenn,
};

/** The rocket standing on its engines at the origin. */
export function buildRocket(id: string): THREE.Group {
  const shape = ROCKET_SHAPES[id];
  const kit = new Kit();
  const marks = new Markings();
  const build = shape.design ? DESIGNS[shape.design] : buildUsual;
  build({ kit, marks, shape, levels: levelsOf(shape) });
  marks.addTo(kit);
  return kit.build();
}

/** Frees what belongs to this rocket alone: its shapes and its sheet of markings. The surfaces are shared. */
export function disposeRocket(rocket: THREE.Object3D): void {
  rocket.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    if (part.material.name !== 'markings') return;
    part.material.map.dispose();
    part.material.dispose();
  });
}
