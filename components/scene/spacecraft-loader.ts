'use client';

/** Loads spacecraft models: a light one for the globe, a detailed one up close. */

import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createSurface, type SunlitUniform } from './spacecraft-surfaces';

export interface Spacecraft {
  /** One unit is a metre; body axes as in lib/attitude.ts. */
  root: THREE.Object3D;
  /** Longest side, metres. */
  metres: number;
  /** Solar-array joints, outermost first; `userData.sunHinge` is the axis. */
  hinges: THREE.Object3D[];
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const files = new Map<string, Promise<THREE.Object3D | null>>();

/**
 * Files store positions as scaled integers; surface detail needs real metres.
 * Identical parts share one geometry at different places, so each gets its own.
 */
function toMetres(mesh: THREE.Mesh): void {
  mesh.updateMatrix();
  const shared: THREE.BufferGeometry = mesh.geometry;
  const packed = shared.getAttribute('position');
  const positions = new Float32Array(packed.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < packed.count; i++) point.fromBufferAttribute(packed, i).applyMatrix4(mesh.matrix).toArray(positions, i * 3);

  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(shared.attributes)) geometry.setAttribute(name, attribute);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(shared.index);
  geometry.computeBoundingSphere();
  mesh.geometry = geometry;
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
}

function loadFile(file: string): Promise<THREE.Object3D | null> {
  let loading = files.get(file);
  if (!loading) {
    loading = loader.loadAsync(`/models/${file}.glb`).then(({ scene }) => {
      scene.traverse(object => { if (object instanceof THREE.Mesh) toMetres(object); });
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

/** A copy of its own, sharing the geometry but with its own sunlight. */
function assemble(template: THREE.Object3D, isLite: boolean, sunlit: SunlitUniform): Spacecraft {
  const root = template.clone(true);
  const metres: number = root.getObjectByName('body')?.userData.metres ?? 10;
  const materials = new Map<THREE.Material, THREE.Material>();
  const hinges: THREE.Object3D[] = [];
  root.traverse(object => {
    if (object.userData.sunHinge) hinges.push(object);
    if (!(object instanceof THREE.Mesh)) return;
    const source = object.material as THREE.MeshStandardMaterial;
    if (!materials.has(source)) materials.set(source, createSurface(source, { sunlit, metres, isLite }));
    object.material = materials.get(source)!;
    object.castShadow = object.receiveShadow = !isLite;
    object.raycast = () => {}; // clicks use a simple sphere instead
  });
  return { root, metres, hinges };
}

/** For a drawing that is made once. Null if the model did not load. */
export async function loadSpacecraft(file: string, sunlit: SunlitUniform): Promise<Spacecraft | null> {
  const template = await loadFile(file);
  return template && assemble(template, false, sunlit);
}

export const discardSurfaces = ({ root }: Spacecraft): void =>
  root.traverse(object => { if (object instanceof THREE.Mesh) (object.material as THREE.Material).dispose(); });

function useModelFile(file: string | null): { file: string; template: THREE.Object3D } | null {
  const [loaded, setLoaded] = useState<{ file: string; template: THREE.Object3D } | null>(null);
  useEffect(() => {
    if (!file) return;
    let isCurrent = true;
    loadFile(file).then(template => { if (isCurrent && template) setLoaded({ file, template }); });
    return () => { isCurrent = false; };
  }, [file]);
  return loaded?.file === file ? loaded : null;
}

interface Wanted {
  /** Load the light version, if the model has one. */
  lite: boolean;
  detailed: boolean;
}

/** The best version loaded so far; null until there is one. */
export function useSpacecraft(file: string, wanted: Wanted, sunlit: SunlitUniform): Spacecraft | null {
  const lite = useModelFile(wanted.lite ? `${file}-lite` : null);
  const detailed = useModelFile(wanted.detailed ? file : null);
  const isLite = !detailed;
  const template = (detailed ?? lite)?.template ?? null;
  const spacecraft = useMemo(() => template && assemble(template, isLite, sunlit), [template, isLite, sunlit]);
  useEffect(() => () => { if (spacecraft) discardSurfaces(spacecraft); }, [spacecraft]);
  return spacecraft;
}
