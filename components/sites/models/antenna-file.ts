/**
 * antenna-file.ts
 *
 * NASA's own models of its 34 m and 70 m deep-space antennas (see
 * scripts/build-antennas.mjs). The antenna can be aimed at once; its parts
 * appear on their joints as soon as the file has arrived.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { siteFrame } from '../site-frame';
import { steerable, type SteerableModel } from './steerable';
import { weathered } from './surfaces';

export type AntennaFile = 'dsn-34m' | 'dsn-70m';

interface Measures {
  /** Of the axis the dish tips around. */
  axis: number;
  height: number;
  radius: number;
}
/** Read from NASA's files, which are drawn in metres. */
const MEASURES: Record<AntennaFile, Measures> = {
  'dsn-34m': { axis: 17.13, height: 35.8, radius: 17 },
  'dsn-70m': { axis: 33.9, height: 72.4, radius: 35 },
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const files = new Map<AntennaFile, Promise<THREE.Object3D | null>>();

/** Files store positions as scaled integers; the grain of the paint needs real metres. */
function toMetres(mesh: THREE.Mesh): void {
  mesh.updateMatrix();
  const packed = mesh.geometry.getAttribute('position');
  const positions = new Float32Array(packed.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < packed.count; i++) point.fromBufferAttribute(packed, i).applyMatrix4(mesh.matrix).toArray(positions, i * 3);
  mesh.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.computeBoundingBox();
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
}

function load(file: AntennaFile): Promise<THREE.Object3D | null> {
  let loading = files.get(file);
  if (!loading) {
    loading = loader.loadAsync(`/models/${file}.glb`).then(({ scene }) => {
      const painted = new Set<THREE.Material>();
      scene.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        toMetres(part);
        part.castShadow = part.receiveShadow = true;
        const material = part.material as THREE.MeshStandardMaterial;
        if (!painted.has(material)) weathered(material, { grain: 1.8, bump: 0.05, dirt: 0.3 });
        painted.add(material);
      });
      return scene;
    }).catch(err => {
      console.warn(`[SKYPORT] Could not load the 3D model ${file}:`, err);
      files.delete(file); // try again next time
      return null;
    });
    files.set(file, loading);
  }
  return loading;
}

export function antennaFromFile(file: AntennaFile): SteerableModel {
  const { axis, height, radius } = MEASURES[file];
  const [fixed, turning, tipping] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  void load(file).then(source => {
    if (!source) return;
    const partsOf = (joint: string) => source.getObjectByName(joint)!.children.filter(part => part instanceof THREE.Mesh).map(part => part.clone());
    fixed.add(...partsOf('base'));
    turning.add(...partsOf('azimuth'));
    tipping.add(...partsOf('elevation'));
    siteFrame.areShadowsStale = true;
  });
  return steerable({ fixed, turning, tipping, axis, height, radius });
}
