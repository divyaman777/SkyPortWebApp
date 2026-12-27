/** One model many times over, each copy at its own place and heading. */

import * as THREE from 'three';

export function repeatedAt(object: THREE.Object3D, places: readonly THREE.Matrix4[]): THREE.Group {
  object.updateMatrixWorld(true);
  const group = new THREE.Group();
  const matrix = new THREE.Matrix4();
  object.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    const copies = new THREE.InstancedMesh(part.geometry, part.material, places.length);
    places.forEach((place, k) => copies.setMatrixAt(k, matrix.multiplyMatrices(place, part.matrixWorld)));
    copies.castShadow = copies.receiveShadow = true;
    copies.computeBoundingSphere();
    group.add(copies);
  });
  return group;
}
