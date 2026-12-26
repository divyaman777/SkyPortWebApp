/** Turns a model's description into a 3D object standing at the origin. */

import * as THREE from 'three';
import type { ModelSpec } from '@/lib/sites/site-data';
import { buildDish, type SteerableModel } from './dish';
import { buildEnclosure } from './enclosure';
import { buildChime, buildFast, buildGreenBank, buildLovell, buildRatan } from './landmarks';
import { buildStructure } from './structures';

export interface BuiltModel {
  object: THREE.Object3D;
  height: number;
  /** Half its width. */
  radius: number;
  aim?: SteerableModel['aim'];
  /** Opens a dome's shutters. */
  setOpen?: (isOpen: boolean) => void;
}

export type HeightAt = (east: number, north: number) => number;

/** `heightAt` gives the ground around the model, relative to where it stands. */
export function buildModel(spec: ModelSpec, heightAt: HeightAt): BuiltModel {
  switch (spec.type) {
    case 'dish': return buildDish(spec);
    case 'enclosure': return { ...buildEnclosure(spec), height: spec.height, radius: spec.diameter / 2 };
    case 'structure': return measured(buildStructure(spec));
    case 'landmark':
      switch (spec.name) {
        case 'green-bank': return buildGreenBank();
        case 'lovell': return buildLovell();
        case 'fast': return { object: buildFast(heightAt), height: 175, radius: 300 };
        case 'chime': return measured(buildChime());
        case 'ratan-600': return measured(buildRatan());
      }
  }
}

function measured(object: THREE.Object3D): BuiltModel {
  const { min, max } = new THREE.Box3().setFromObject(object);
  return { object, height: max.y, radius: Math.max(max.x, -min.x, max.z, -min.z) };
}

/** One model many times over, for arrays of identical antennas. All of them hold the pose the model has now. */
export function repeated(object: THREE.Object3D, places: readonly THREE.Vector3[]): THREE.Group {
  object.updateMatrixWorld(true);
  const group = new THREE.Group();
  const matrix = new THREE.Matrix4();
  object.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    const copies = new THREE.InstancedMesh(part.geometry, part.material, places.length);
    places.forEach(({ x, y, z }, k) => copies.setMatrixAt(k, matrix.makeTranslation(x, y, z).multiply(part.matrixWorld)));
    copies.castShadow = copies.receiveShadow = true;
    copies.frustumCulled = false;
    group.add(copies);
  });
  return group;
}

export function disposeGeometry(object: THREE.Object3D): void {
  object.traverse(part => {
    if (part instanceof THREE.Mesh) part.geometry.dispose();
  });
}
