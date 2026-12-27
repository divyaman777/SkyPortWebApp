/** Loads hardware that NASA modelled (scripts/build-rocket-models.mjs) and dresses it in the same surfaces as the rest. */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Kit } from './kit';
import type { SurfaceName } from './surfaces';

/** The file stores small whole numbers; the surfaces need metres. */
function inMetres(packed: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, matrix?: THREE.Matrix4): THREE.BufferAttribute {
  const out = new Float32Array(packed.count * 3);
  const point = new THREE.Vector3();
  for (let k = 0; k < packed.count; k++) {
    point.fromBufferAttribute(packed as THREE.BufferAttribute, k);
    if (matrix) point.applyMatrix4(matrix);
    point.toArray(out, k * 3);
  }
  return new THREE.BufferAttribute(out, 3);
}

export async function loadNasaHardware(name: string): Promise<THREE.Group> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/${name}.glb`);
  scene.updateMatrixWorld(true);
  const kit = new Kit();
  scene.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    const { position, normal, color } = part.geometry.attributes;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', inMetres(position, part.matrixWorld));
    geometry.setAttribute('normal', inMetres(normal));
    geometry.setAttribute('color', inMetres(color));
    geometry.setIndex(part.geometry.index);
    kit.add(part.name as SurfaceName, '#ffffff', geometry);
    part.geometry.dispose();
  });
  return kit.build();
}
