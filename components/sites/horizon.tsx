'use client';

/** Hills, plains and seas beyond the place itself, sinking behind the curve of the Earth. */

import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { curvatureDrop, HORIZON_SIDE, HORIZON_SIZE_M, loadHorizon } from '@/lib/sites/horizon';
import type { GroundNotes } from '@/lib/sites/terrain';
import { triangulate } from '@/lib/sites/triangulate';
import { groundMaterial } from './ground-material';
import { BEYOND_VARIABLES, type Beyond } from './land-beyond';

const FOLDER = '/textures/sites/horizon/';
const MOST_OFF_M = 5;
/** It reaches this far under the wide ground, whose rim goes down into it. */
const OVERLAP_M = 500;
const [RING_START_M, RING_END_M, RING_STEPS] = [HORIZON_SIZE_M * 0.49, 260_000, 24];
const RING_BELOW_M = 6;

const LAST = HORIZON_SIDE - 1;
const METRES = HORIZON_SIZE_M / LAST;

/** Level with the place at the rim of its own ground, so that both meet. */
const dropFrom = (rim: number) => (distance: number) => Math.max(0, curvatureDrop(distance) - curvatureDrop(rim));

function landGeometry(heights: Float32Array, base: number, drop: (distance: number) => number): THREE.BufferGeometry {
  // Bent before it is cut into triangles: otherwise one flat triangle would do for a whole sea
  const bent = heights.map((height, point) => {
    const [row, column] = [Math.floor(point / HORIZON_SIDE), point % HORIZON_SIDE];
    return height - base - drop(Math.hypot(column * METRES - HORIZON_SIZE_M / 2, row * METRES - HORIZON_SIZE_M / 2));
  });
  const { points, triangles } = triangulate(bent, HORIZON_SIDE, MOST_OFF_M);
  const [positions, normals, uvs] = [new Float32Array(points.length * 3), new Float32Array(points.length * 3), new Float32Array(points.length * 2)];
  const at = (row: number, column: number) => heights[THREE.MathUtils.clamp(row, 0, LAST) * HORIZON_SIDE + THREE.MathUtils.clamp(column, 0, LAST)];
  const normal = new THREE.Vector3();
  points.forEach((point, k) => {
    const [row, column] = [Math.floor(point / HORIZON_SIDE), point % HORIZON_SIDE];
    const [x, z] = [column * METRES - HORIZON_SIZE_M / 2, row * METRES - HORIZON_SIZE_M / 2];
    positions.set([x, bent[point], z], k * 3);
    normal.set(at(row, column - 1) - at(row, column + 1), 2 * METRES, at(row - 1, column) - at(row + 1, column)).normalize().toArray(normals, k * 3);
    uvs.set([column / LAST, 1 - row / LAST], k * 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(triangles), 1));
  return geometry;
}

/** What nobody can tell apart any more: one colour, as low as the land around it. */
function ringGeometry(level: number, drop: (distance: number) => number): THREE.BufferGeometry {
  const geometry = new THREE.RingGeometry(RING_START_M, RING_END_M, 96, RING_STEPS).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  for (let k = 0; k < position.count; k++) position.setY(k, level - RING_BELOW_M - drop(Math.hypot(position.getX(k), position.getZ(k))));
  return geometry;
}

const lowestRim = (heights: Float32Array): number =>
  Array.from({ length: HORIZON_SIDE }, (_, k) => Math.min(heights[k], heights[LAST * HORIZON_SIDE + k], heights[k * HORIZON_SIDE], heights[k * HORIZON_SIDE + LAST]))
    .reduce((lowest, height) => Math.min(lowest, height));

interface HorizonProps {
  placeId: string;
  notes: GroundNotes;
  /** Colour of the land at the edge of the photos. */
  farther: THREE.MeshStandardMaterial;
  /** Set where a camera flies over the land: a sharper photo for the nearer part of it. */
  beyond?: Beyond;
}

export function Horizon({ placeId, notes: { base, far }, farther, beyond }: HorizonProps) {
  const { gl } = useThree();
  const [heights, setHeights] = useState<Float32Array | null>(null);
  const material = useMemo(() => {
    const hole = new THREE.Vector3(far.east, -far.north, far.size - 2 * OVERLAP_M);
    return groundMaterial({
      // The mesh of a bent sea lies up to MOST_OFF_M above it
      name: beyond ? 'horizon-flown-over' : 'horizon', defines: { SEA_SLACK: (MOST_OFF_M * 2).toFixed(1), ...(beyond && { KNOWS_WATER: '' }) },
      uniforms: { uCut: { value: hole }, ...beyond }, declare: `uniform vec3 uCut;${beyond ? BEYOND_VARIABLES : ''}`,
      afterPhoto: `if (all(lessThan(abs(vGround.xz - uCut.xy), vec2(uCut.z * 0.5)))) discard;${beyond ? '\naddBeyond(1.0, diffuseColor.rgb);' : ''}`,
    });
  }, [far, beyond]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    let isGone = false;
    let photo: THREE.Texture | null = null;
    Promise.all([loadHorizon(placeId), new THREE.TextureLoader().setPath(FOLDER).loadAsync(`${placeId}.webp`)])
      .then(([loaded, texture]) => {
        if (isGone) return texture.dispose();
        photo = texture;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = gl.capabilities.getMaxAnisotropy();
        material.map = texture;
        material.color.set('#ffffff');
        material.needsUpdate = true;
        setHeights(loaded);
      })
      .catch(error => console.warn('[SKYPORT] No land beyond the site:', error));
    return () => {
      isGone = true;
      photo?.dispose();
      setHeights(null);
    };
  }, [gl, material, placeId]);

  const geometries = useMemo(() => {
    const drop = dropFrom(far.size / 2);
    return heights
      ? { land: landGeometry(heights, base, drop), ring: ringGeometry(lowestRim(heights) - base, drop) }
      : null;
  }, [heights, base, far]);
  useEffect(() => () => { geometries?.land.dispose(); geometries?.ring.dispose(); }, [geometries]);

  return geometries && (
    <>
      <mesh geometry={geometries.land} material={material} />
      <mesh geometry={geometries.ring} material={farther} />
    </>
  );
}
