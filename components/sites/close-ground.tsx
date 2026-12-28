'use client';

/** The last few hundred metres around a site: measured ground under a sharp photo. */

import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CLOSE_SIDE, type CloseGround as Ground } from '@/lib/sites/closeup';
import { triangulate } from '@/lib/sites/triangulate';
import { bandsBetween, rimOf, ringsBelow } from './ground-rim';
import { groundMaterial, KINDS_VARIABLES, KINDS_VERTEX } from './ground-material';

const FOLDER = '/textures/sites/close/';
const MOST_OFF_M = 0.07;
/** Its rim reaches into the ground, so that no gap shows where the wide ground takes over. */
const RIM_DEPTH_M = 6;
const NORMAL_DEPTH_M = 1;

const inside = (point: number) => Math.min(CLOSE_SIDE - 1, Math.max(0, point));

/** Directions of the ground at every measured point, x and z: sharper than the few triangles could tell. */
function slopesOf({ heights, notes }: Ground): THREE.DataTexture {
  const metres = notes.size / (CLOSE_SIDE - 1);
  const data = new Uint16Array(CLOSE_SIDE * CLOSE_SIDE * 2);
  const at = (row: number, column: number) => heights[inside(row) * CLOSE_SIDE + inside(column)];
  for (let row = 0; row < CLOSE_SIDE; row++) {
    for (let column = 0; column < CLOSE_SIDE; column++) {
      const east = (at(row, column + 1) - at(row, column - 1)) / (2 * metres);
      const south = (at(row + 1, column) - at(row - 1, column)) / (2 * metres);
      const length = Math.hypot(east, south, NORMAL_DEPTH_M);
      const k = (row * CLOSE_SIDE + column) * 2;
      data[k] = THREE.DataUtils.toHalfFloat(-east / length);
      data[k + 1] = THREE.DataUtils.toHalfFloat(-south / length);
    }
  }
  const texture = new THREE.DataTexture(data, CLOSE_SIDE, CLOSE_SIDE, THREE.RGFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Share of the half width from which a square painted from the map takes on the look of the ground around it. */
const MELTS_FROM = '0.55';

const RIM_STEP = 8;

function meshOf({ heights, notes }: Ground): THREE.BufferGeometry {
  const { points, triangles } = triangulate(heights, CLOSE_SIDE, MOST_OFF_M);
  const metres = notes.size / (CLOSE_SIDE - 1);
  const rim = rimOf(CLOSE_SIDE, RIM_STEP);
  const RINGS = 3;
  const positions = new Float32Array((points.length + rim.length * RINGS) * 3);
  const uvs = new Float32Array((points.length + rim.length * RINGS) * 2);
  const cellOf = (point: number) => [point % CLOSE_SIDE, Math.floor(point / CLOSE_SIDE)];
  const placeOf = (point: number) => {
    const [column, row] = cellOf(point);
    return [notes.at[0] - notes.size / 2 + column * metres, heights[point], -notes.at[1] - notes.size / 2 + row * metres];
  };
  const put = (vertex: number, point: number, place: number[]) => {
    const [column, row] = cellOf(point);
    positions.set(place, vertex * 3);
    uvs.set([column / (CLOSE_SIDE - 1), 1 - row / (CLOSE_SIDE - 1)], vertex * 2);
  };
  points.forEach((point, k) => put(k, point, placeOf(point)));
  const ringAt = (ring: number) => (k: number) => points.length + ring * rim.length + k;
  rim.forEach(({ point, out }, k) => {
    const top = placeOf(point);
    [top, ...ringsBelow(top, out, RIM_DEPTH_M)].forEach((place, ring) => put(ringAt(ring)(k), point, place));
  });
  const skirt = bandsBetween([0, 1, 2].map(ringAt), rim.length);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(positions.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array([...triangles, ...skirt]), 1));
  return geometry;
}

interface CloseGroundProps {
  ground: Ground;
  /** Another photo than the square's own; a file in the public folder. */
  photoFile?: string;
  onPhoto: (photo: THREE.Texture | null) => void;
}

export function CloseGround({ ground, photoFile, onPhoto }: CloseGroundProps) {
  const { gl } = useThree();
  const geometry = useMemo(() => meshOf(ground), [ground]);
  const slopes = useMemo(() => slopesOf(ground), [ground]);
  const [kinds, shade] = useMemo(() => [0, 1].map(() => ({ value: null as THREE.Texture | null })), []);
  const material = useMemo(() => groundMaterial({
    name: ground.notes.melts ? 'close-melting' : 'close',
    defines: { HAS_KINDS: '', ...(ground.notes.melts ? { MELTS: MELTS_FROM, PATCH_SIZES: '2' } : {}) }, uniforms: { uSlopes: { value: slopes }, uKinds: kinds, uShade: shade },
    declare: `uniform sampler2D uSlopes, uShade;\n${KINDS_VARIABLES}`, afterPhoto: 'openSky = texture2D(uShade, vKindsUv).r;', ...KINDS_VERTEX,
    normal: 'vec3(texture2D(uSlopes, vec2(vKindsUv.x, 1.0 - vKindsUv.y)).xy, 0.0).xzy;\ngroundNormal.y = sqrt(max(0.0025, 1.0 - dot(groundNormal.xz, groundNormal.xz)))',
  }), [ground, slopes, kinds, shade]);

  useEffect(() => {
    let isGone = false;
    const loader = new THREE.TextureLoader().setPath(FOLDER);
    const loaded: THREE.Texture[] = [];
    Promise.all([photoFile ?? `${ground.siteId}.webp`, `${ground.siteId}-kinds.webp`, `${ground.siteId}-shade.webp`].map(file => loader.loadAsync(file)))
      .then(([photo, kindsMap, shadeMap]) => {
        loaded.push(photo, kindsMap, shadeMap);
        if (isGone) return loaded.forEach(texture => texture.dispose());
        photo.colorSpace = THREE.SRGBColorSpace;
        photo.anisotropy = gl.capabilities.getMaxAnisotropy();
        gl.initTexture(photo);
        kinds.value = kindsMap;
        shade.value = shadeMap;
        material.map = photo;
        material.color.set('#ffffff');
        material.needsUpdate = true;
        onPhoto(photo);
      })
      .catch(error => console.warn('[SKYPORT] Close photo unavailable:', error));
    return () => {
      isGone = true;
      onPhoto(null);
      loaded.forEach(texture => texture.dispose());
    };
  }, [gl, ground, photoFile, kinds, shade, material, onPhoto]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => { material.dispose(); slopes.dispose(); }, [material, slopes]);

  return <mesh geometry={geometry} material={material} receiveShadow castShadow />;
}
