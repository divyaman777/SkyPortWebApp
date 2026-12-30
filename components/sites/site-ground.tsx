'use client';

/** The real ground: satellite and aerial photos over measured heights. */

import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CloseGround } from '@/lib/sites/closeup';
import { GRID, SIDE, type NearSquare, type Square, type Terrain } from '@/lib/sites/terrain';
import { groundMaterial, loadGroundDetail, KINDS_VARIABLES, KINDS_VERTEX, PHOTO_EXPOSURE } from './ground-material';
import { bandsBetween, rimOf, ringsBelow } from './ground-rim';
import { Horizon } from './horizon';
import { BEYOND_VARIABLES, createBeyond, showBeyond, type Beyond, type BeyondPhoto } from './land-beyond';

const PHOTO_FOLDER = '/textures/sites/';
/** The rim of the wide ground goes down this far, into the coarser land beyond. */
const RIM_DEPTH_M = 150;
const NEAR_RIM_DEPTH_M = 6;

/** Around its edge a sharper photo melts into the wide one below, so that no border shows. */
const EDGE_VARIABLES = /* glsl */ `
  uniform sampler2D uWide;
  uniform vec3 uWideSquare;  // centre in x and z, width
  uniform vec3 uSharpSquare;
  uniform float uHasWide;`;
const EDGE_BLEND = /* glsl */ `
  {
    vec2 fromCentre = abs(vGround.xz - uSharpSquare.xy) * 2.0 / uSharpSquare.z;
    float edge = smoothstep(0.8, 0.99, max(fromCentre.x, fromCentre.y)) * uHasWide;
    vec2 wideUv = (vGround.xz - uWideSquare.xy) / uWideSquare.z * vec2(1.0, -1.0) + 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uWide, wideUv).rgb, edge);

  }`;

/** Where measured ground lies, the coarse one makes way. */
const CUT_VARIABLES = 'uniform vec3 uCut;';
const CUT = 'if (all(lessThan(abs(vGround.xz - uCut.xy), vec2(uCut.z * 0.5 - 0.6)))) discard;';
const NO_CUT = new THREE.Vector3(0, 0, -1);

const inScene = ({ east, north, size }: Square) => new THREE.Vector3(east, -north, size);

type Cut = THREE.IUniform<THREE.Vector3>;
const wideGroundMaterial = (cut: Cut) => groundMaterial({ name: 'wide', defines: { PATCH_SIZES: '2' }, declare: CUT_VARIABLES, afterPhoto: CUT, uniforms: { uCut: cut } });

/** A sharper photo of the land around the place, for cameras that fly over it, and a map that is white where there is water: files in the public folder, and metres across. */
export interface FlownOver { around: string; water: string; size: number; near: string; beyond: BeyondPhoto }

/** Done before the land beyond begins, which reaches a little way under this ground and here and there above it. */
const MELTING = /* glsl */ `
  {
    vec2 fromCentre = abs(vGround.xz - uOwnSquare.xy) * 2.0 / uOwnSquare.z;
    addBeyond(smoothstep(0.62, 0.9, max(fromCentre.x, fromCentre.y)), diffuseColor.rgb);
  }`;

const AROUND_VARIABLES = 'uniform vec3 uOwnSquare;\nuniform sampler2D uAround, uAroundWater;\nuniform float uAroundSize, uHasAround;';
const AROUND = /* glsl */ `
  {
    vec2 aroundUv = vGround.xz / uAroundSize * vec2(1.0, -1.0) + 0.5;
    vec2 aroundOff = abs(aroundUv - 0.5) * 2.0;
    float isAround = (1.0 - smoothstep(0.9, 0.995, max(aroundOff.x, aroundOff.y))) * uHasAround;
    diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uAround, aroundUv).rgb, isAround);
    knownWater = mix(knownWater, vec2(texture2D(uAroundWater, aroundUv).r, 1.0), isAround);
  }`;

/** The same, but towards its edge it melts into the photo of the land beyond; `userData.setAround` takes the sharper photo and its water. */
function meltingWideMaterial(square: Square, cut: Cut, size: number, beyond: Beyond): THREE.MeshStandardMaterial {
  const [around, water, hasAround] = [{ value: null as THREE.Texture | null }, { value: null as THREE.Texture | null }, { value: 0 }];
  const material = groundMaterial({
    name: 'wide-melting', defines: { PATCH_SIZES: '2', KNOWS_WATER: '' }, declare: CUT_VARIABLES + BEYOND_VARIABLES + AROUND_VARIABLES, afterPhoto: CUT + MELTING + AROUND,
    uniforms: { ...beyond, uAround: around, uAroundWater: water, uHasAround: hasAround, uAroundSize: { value: size }, uCut: cut, uOwnSquare: { value: inScene(square) } },
  });
  material.userData.setAround = (photo: THREE.Texture, waterMap: THREE.Texture) => {
    around.value = photo;
    water.value = waterMap;
    hasAround.value = 1;
  };
  return material;
}

/** `userData.setWide` hands it the wide photo once that has loaded, `setKinds` what the ground is made of. */
function sharpGroundMaterial(square: Square, wideSquare: Square, cut: Cut): THREE.MeshStandardMaterial {
  const wide = { value: null as THREE.Texture | null };
  const hasWide = { value: 0 };
  const kinds = { value: null as THREE.Texture | null };
  const hasKinds = Boolean(square.photo?.kinds);
  const material = groundMaterial({
    name: hasKinds ? 'sharp-kinds' : 'sharp', afterPhoto: CUT + EDGE_BLEND,
    declare: CUT_VARIABLES + EDGE_VARIABLES + (hasKinds ? KINDS_VARIABLES : ''), ...(hasKinds ? { defines: { HAS_KINDS: '', PATCH_SIZES: '1' }, ...KINDS_VERTEX } : { defines: { PATCH_SIZES: '1' } }),
    uniforms: { uKinds: kinds, uCut: cut, uWide: wide, uHasWide: hasWide, uWideSquare: { value: inScene(wideSquare) }, uSharpSquare: { value: inScene(square) } },
  });
  material.userData.setKinds = (texture: THREE.Texture) => { kinds.value = texture; };
  material.userData.setWide = (texture: THREE.Texture) => {
    wide.value = texture;
    hasWide.value = 1;
  };
  return material;
}

/** `isCovered` leaves out cells of the wide grid under a sharper one. `within` maps the photo of a larger square onto this one. */
function gridGeometry(heights: Float32Array, square: Square, within: Square, isCovered: (row: number, column: number) => boolean = () => false, rimDepth = 0): THREE.BufferGeometry {
  const step = square.size / GRID;
  const [positions, uvs] = [new Float32Array(SIDE * SIDE * 3), new Float32Array(SIDE * SIDE * 2)];
  const indices: number[] = [];
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      const k = row * SIDE + column;
      const [east, north] = [square.east - square.size / 2 + column * step, square.north + square.size / 2 - row * step];
      positions.set([east, heights[k], -north], k * 3);
      uvs.set([(east - within.east) / within.size + 0.5, (north - within.north) / within.size + 0.5], k * 2);
      if (row === GRID || column === GRID || isCovered(row, column)) continue;
      indices.push(k, k + SIDE, k + 1, k + 1, k + SIDE, k + SIDE + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return rimDepth > 0 ? withRim(geometry, rimDepth) : geometry;
}

/** A lip and walls down from the four edges. They take their colour and light from the edge, so that they do not stand out. */
function withRim(grid: THREE.BufferGeometry, depth: number): THREE.BufferGeometry {
  const rim = rimOf(SIDE);
  const ringAt = (ring: number) => (k: number) => SIDE * SIDE + ring * rim.length + k;
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const { array, itemSize } = grid.getAttribute(name) as THREE.BufferAttribute;
    const values = new Float32Array(array.length + 2 * rim.length * itemSize);
    values.set(array);
    rim.forEach(({ point, out }, k) => {
      const own = [...array.slice(point * itemSize, (point + 1) * itemSize)];
      const rings = name === 'position' ? ringsBelow(own, out, depth) : [own, own];
      rings.forEach((ring, r) => values.set(ring, ringAt(r)(k) * itemSize));
    });
    geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  geometry.setIndex([...grid.getIndex()!.array, ...bandsBetween([k => rim[k].point, ringAt(0), ringAt(1)], rim.length)]);
  grid.dispose();
  return geometry;
}

const covers = ({ row, column, cells }: NearSquare) => (r: number, c: number): boolean => {
  const fromSouth = GRID - 1 - r;
  return fromSouth >= row && fromSouth < row + cells && c >= column && c < column + cells;
};

/** Mean colour along the edge of a photo, for the land beyond it. */
function edgeColor(image: CanvasImageSource): THREE.Color {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const sum = [0, 0, 0];
  let count = 0;
  for (let k = 0; k < size * size; k++) {
    const [x, y] = [k % size, Math.floor(k / size)];
    if (x > 0 && y > 0 && x < size - 1 && y < size - 1) continue;
    count++;
    for (let c = 0; c < 3; c++) sum[c] += data[k * 4 + c];
  }
  return new THREE.Color().setRGB(sum[0] / count / 255, sum[1] / count / 255, sum[2] / count / 255, THREE.SRGBColorSpace).multiplyScalar(1 / PHOTO_EXPOSURE);
}

interface SiteGroundProps {
  placeId: string;
  terrain: Terrain;
  /** Ground drawn from closer up, which this one leaves out. */
  close: CloseGround | null;
  /** Called once the wide photo is on the ground. */
  onReady: () => void;
  /** Set where the camera flies over the land: from high above, the edge of the wide photo would show. */
  flownOver?: FlownOver;
}

export function SiteGround({ placeId, terrain, close, onReady, flownOver }: SiteGroundProps) {
  const { gl } = useThree();
  useEffect(loadGroundDetail, []);
  const { far, near } = terrain.notes;
  const beyondMaterial = useMemo(() => groundMaterial({ name: 'beyond' }), []);
  useEffect(() => () => beyondMaterial.dispose(), [beyondMaterial]);

  const cut = useMemo<Cut>(() => ({ value: NO_CUT }), []);
  useEffect(() => {
    cut.value = close ? new THREE.Vector3(close.notes.at[0], -close.notes.at[1], close.notes.size) : NO_CUT;
  }, [cut, close]);
  const beyond = useMemo(() => (flownOver ? createBeyond(flownOver.beyond.size) : undefined), [flownOver]);
  const farMaterial = useMemo(() => (flownOver && beyond ? meltingWideMaterial(far, cut, flownOver.size, beyond) : wideGroundMaterial(cut)), [far, cut, flownOver, beyond]);
  const nearMaterials = useMemo(() => near.map(square => (square.photo ? sharpGroundMaterial(square, far, cut) : farMaterial)), [near, far, farMaterial, cut]);
  const farGeometry = useMemo(() => {
    const covered = near.map(covers);
    return gridGeometry(terrain.far, far, far, (row, column) => covered.some(isIn => isIn(row, column)), RIM_DEPTH_M);
  }, [terrain, far, near]);
  const nearGeometries = useMemo(
    () => near.map((square, k) => gridGeometry(terrain.near[k], square, square.photo ? square : far, undefined, NEAR_RIM_DEPTH_M)),
    [terrain, near, far],
  );

  useEffect(() => {
    let isGone = false;
    const loader = new THREE.TextureLoader().setPath(PHOTO_FOLDER);
    const textures: THREE.Texture[] = [];
    const load = async (file: string): Promise<THREE.Texture | null> => {
      const texture = await loader.loadAsync(file);
      if (isGone) {
        texture.dispose();
        return null;
      }
      textures.push(texture);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = gl.capabilities.getMaxAnisotropy();
      gl.initTexture(texture);
      return texture;
    };
    const show = async (file: string, material: THREE.MeshStandardMaterial): Promise<THREE.Texture | null> => {
      const texture = await load(file);
      if (!texture) return null;
      material.map = texture;
      material.color.set('#ffffff');
      material.needsUpdate = true;
      return texture;
    };
    const showAll = async () => {
      const wide = await show(far.photo.file, farMaterial);
      if (!wide) return;
      beyondMaterial.color.copy(edgeColor(wide.image as CanvasImageSource));
      onReady();
      const [around, water] = flownOver ? await Promise.all([load(flownOver.around), load(flownOver.water)]) : [null, null];
      if (around && water) farMaterial.userData.setAround(around, water);
      nearMaterials.forEach(({ userData }) => userData.setWide?.(wide));
      await Promise.all(near.map(async ({ photo }, k) => {
        if (!photo) return;
        if (photo.kinds) {
          const kinds = await loader.loadAsync(photo.kinds);
          textures.push(kinds);
          nearMaterials[k].userData.setKinds(kinds);
        }
        await show(flownOver && k === 0 ? flownOver.near : photo.file, nearMaterials[k]);
      }));
      if (!flownOver || !beyond) return;
      const [photo, itsWater] = await Promise.all([load(flownOver.beyond.photo), load(flownOver.beyond.water)]);
      if (photo && itsWater) showBeyond(beyond, photo, itsWater);
    };
    showAll().catch(error => {
      console.warn('[SKYPORT] Ground photo unavailable:', error);
      if (!isGone) onReady();
    });
    return () => {
      isGone = true;
      textures.forEach(texture => texture.dispose());
    };
  }, [gl, far, near, farMaterial, nearMaterials, beyondMaterial, onReady, flownOver, beyond]);

  useEffect(() => () => { [farGeometry, ...nearGeometries].forEach(geometry => geometry.dispose()); }, [farGeometry, nearGeometries]);
  useEffect(() => () => { [farMaterial, ...nearMaterials].forEach(material => material.dispose()); }, [farMaterial, nearMaterials]);

  return (
    <>
      <mesh geometry={farGeometry} material={farMaterial} receiveShadow castShadow />
      {nearGeometries.map((geometry, k) => <mesh key={k} geometry={geometry} material={nearMaterials[k]} receiveShadow castShadow />)}
      <Horizon placeId={placeId} notes={terrain.notes} farther={beyondMaterial} beyond={beyond} />
    </>
  );
}
