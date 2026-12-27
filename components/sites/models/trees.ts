/**
 * trees.ts
 *
 * Trees and tall bushes: each stands where the laser scan found one, as high
 * and as wide as the scan measured, in the colour the photo has there. What
 * kind of tree it is nobody recorded, so all have the shape that is typical of
 * the region's natural forest: a round broad-leaved crown, or a conifer's.
 */

import * as THREE from 'three';
import type { CloseGround, Tree } from '@/lib/sites/closeup';
import { PHOTO_EXPOSURE } from '../ground-material';

const SHAPES = 3;
const CLUMPS = 34;
const WHORLS = 9;
const BRANCHES = 6;
const LEAF_SIDE = 256;
/** The crown starts at this share of the height; bushes have leaves down to the ground. */
const EDGE_SHARE = 0.72; // of the half width: beyond it ever fewer trees stand, or the forest would end in a wall
const crownFoot = (height: number) => (height < 4 ? 0.05 : 0.24);

/** Always the same numbers, so that every visitor sees the same trees. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A bunch of leaves, brighter towards the top. */
function leafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LEAF_SIDE;
  const context = canvas.getContext('2d')!;
  const random = randomFrom(7);
  for (let k = 0; k < 420; k++) {
    const [angle, out] = [random() * 2 * Math.PI, Math.sqrt(random()) * (0.3 + 0.17 * random())];
    const [x, y] = [0.5 + Math.cos(angle) * out, 0.5 + Math.sin(angle) * out].map(v => v * LEAF_SIDE);
    const light = Math.round(120 + 120 * (k / 420) * (0.6 + 0.4 * random()));
    context.fillStyle = `rgb(${light}, ${light}, ${light})`;
    context.beginPath();
    context.ellipse(x, y, LEAF_SIDE * (0.018 + 0.018 * random()), LEAF_SIDE * (0.009 + 0.008 * random()), random() * Math.PI, 0, 2 * Math.PI);
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

/** A flat card with a bunch of leaves on it: two half sides from its middle. */
interface LeafCard { middle: THREE.Vector3; across: THREE.Vector3; along: THREE.Vector3 }

/** Bunches evenly round an egg-shaped crown, some deeper inside. */
function roundCrown(random: () => number, shape: number, middle: number, half: number): LeafCard[] {
  return Array.from({ length: CLUMPS }, (_, k) => {
    const y = 1 - (2 * (k + 0.5)) / CLUMPS;
    const turn = k * 2.39996 + shape;
    const out = 0.5 + 0.28 * Math.sqrt(random());
    const ring = Math.sqrt(1 - y * y);
    const facing = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const across = new THREE.Vector3().crossVectors(facing, new THREE.Vector3(0.3, 1, 0.2).normalize()).normalize();
    const along = new THREE.Vector3().crossVectors(facing, across);
    const reach = 0.4 + 0.16 * random();
    along.y *= half * 1.5;
    return { middle: new THREE.Vector3(Math.cos(turn) * ring * out, middle + y * out * half * 1.12, Math.sin(turn) * ring * out), across: across.multiplyScalar(reach), along: along.multiplyScalar(reach) };
  });
}

/** Whorls of hanging branches that get shorter towards the tip, as on a spruce. */
function conicalCrown(random: () => number, shape: number, foot: number): LeafCard[] {
  return Array.from({ length: WHORLS * BRANCHES }, (_, k) => {
    const whorl = Math.floor(k / BRANCHES);
    const up = (whorl + 0.4 * random()) / WHORLS;
    const length = (1 - up) ** 0.85 * (0.85 + 0.25 * random()) + 0.05;
    const turn = ((k % BRANCHES) + 0.5 * (whorl % 2) + 0.35 * random()) * (2 * Math.PI / BRANCHES) + shape;
    const outwards = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    const droop = 0.05 + 0.05 * (1 - up);
    return {
      middle: outwards.clone().multiplyScalar(length * 0.5).setY(foot + (0.97 - foot) * up),
      across: new THREE.Vector3(-outwards.z, 0.04 * (random() - 0.5), outwards.x).multiplyScalar(length * 0.42),
      along: outwards.clone().multiplyScalar(length * 0.55).setY(-droop),
    };
  });
}

/** One tree in a box 1 high and 1 in radius. `aLeaf` is 1 for leaves and 0 for wood; `aInner` tells how deep inside the crown a point is. */
function treeGeometry(shape: number, foot: number, isConifer: boolean): THREE.BufferGeometry {
  const random = randomFrom(shape * 101 + 13);
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], leaf: number[] = [], inner: number[] = [], indices: number[] = [];
  const middle = new THREE.Vector3(0, (1 + foot) / 2, 0);
  const half = (1 - foot) / 2;
  const add = (point: THREE.Vector3, normal: THREE.Vector3, uv: readonly [number, number], isLeaf: number, depth: number) => {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(...uv);
    leaf.push(isLeaf);
    inner.push(depth);
  };
  const crown = isConifer ? conicalCrown(random, shape, foot) : roundCrown(random, shape, middle.y, half);
  for (const { middle: spot, across, along } of crown) {
    const first = positions.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const corner = spot.clone().addScaledVector(across, (u - 0.5) * 2).addScaledVector(along, (v - 0.5) * 2);
      const normal = isConifer ? new THREE.Vector3(corner.x, 0.45, corner.z) : corner.clone().sub(middle);
      if (!isConifer) normal.y = normal.y / half + 0.25;
      const depth = isConifer
        ? THREE.MathUtils.clamp(1 - Math.hypot(corner.x, corner.z) / (1.05 - corner.y), 0, 1) * 0.8
        : THREE.MathUtils.clamp(1.15 - normal.length(), 0, 1) * 0.6 + THREE.MathUtils.clamp((middle.y - corner.y) / half, 0, 1) * 0.35;
      add(corner, normal.normalize(), [u, v], 1, depth);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const sides = 6;
  const first = positions.length / 3;
  for (const [y, radius] of [[-0.06, 0.055], [isConifer ? 0.95 : middle.y, isConifer ? 0.006 : 0.022]]) {
    for (let s = 0; s <= sides; s++) {
      const out = new THREE.Vector3(Math.cos((s / sides) * 2 * Math.PI), 0, Math.sin((s / sides) * 2 * Math.PI));
      add(out.clone().multiplyScalar(radius).setY(y), out, [0.5, 0.5], 0, 0.2);
    }
  }
  for (let s = 0; s < sides; s++) {
    const [a, b] = [first + s, first + s + sides + 1];
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 1));
  geometry.setAttribute('aInner', new THREE.Float32BufferAttribute(inner, 1));
  geometry.setIndex(indices);
  return geometry;
}

const VERTEX = /* glsl */ `
  attribute float aLeaf, aInner;
  attribute vec2 aGround;
  uniform sampler2D uPhoto;
  varying float vLeaf, vInner;
  varying vec3 vCrown;`;
/** From straight above a crown shows its sunlit top, and the gaps in it: its leaves are a little brighter. */
const LEAF_GAIN = 1.55;
const CROWN_COLOUR = /* glsl */ `
  vLeaf = aLeaf;
  vInner = aInner;
  {
    vec3 soft = min(textureLod(uPhoto, aGround, 2.5).rgb, vec3(0.985));
    vec3 squared = soft * soft;
    vCrown = soft / sqrt(sqrt(1.0 - squared * squared)) * ${(LEAF_GAIN / PHOTO_EXPOSURE).toFixed(4)};
    // Brighter than any leaf: the photo shows a roof or a road there
    float shine = dot(vCrown, vec3(1.0 / 3.0));
    vCrown = mix(vCrown, vec3(0.085, 0.11, 0.05), smoothstep(0.24, 0.36, shine));
  }`;

function treeMaterial(leaves: THREE.Texture, photo: THREE.Texture | null): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: leaves, alphaTest: 0.42, roughness: 0.75, side: THREE.DoubleSide, alphaToCoverage: true });
  const blank = new THREE.DataTexture(new Uint8Array([60, 74, 40, 255]), 1, 1);
  blank.needsUpdate = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.uPhoto = { value: photo ?? blank };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CROWN_COLOUR}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLeaf, vInner;\nvarying vec3 vCrown;')
      .replace('#include <map_fragment>', /* glsl */ `
        vec4 bunch = texture2D(map, vMapUv);
        diffuseColor = vLeaf > 0.5 ? vec4(vCrown * bunch.r * 1.35, bunch.a) : vec4(0.12, 0.095, 0.07, 1.0);`)
      // Leaves are lit as part of a round crown, not as the flat cards they are
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.0 - 0.75 * vInner;
        reflectedLight.directDiffuse *= 1.0 - 0.55 * vInner;
        reflectedLight.indirectSpecular *= 0.3;`);
  };
  material.customProgramCacheKey = () => 'tree';
  return material;
}

export function buildTrees(ground: CloseGround, photo: THREE.Texture | null) {
  const { at, size, trees, conifers = false } = ground.notes;
  const leaves = leafTexture();
  const material = treeMaterial(leaves, photo);
  const shadowMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaves, alphaTest: 0.42, side: THREE.DoubleSide });
  const object = new THREE.Group();
  const isKept = ([east, north]: Tree) => {
    const out = Math.max(Math.abs(east), Math.abs(north)) / (size / 2);
    return ((Math.abs(east * 7.31 + north * 3.17) * 10) % 1) * (1 - EDGE_SHARE) < 1 - out;
  };
  const standing = trees.filter(isKept);
  const kinds = [true, false].flatMap(isBush => Array.from({ length: SHAPES }, (_, shape) => ({ isBush, shape })));
  for (const { isBush, shape } of kinds) {
    const own = standing.filter(([, , height], k) => (height < 4) === isBush && k % SHAPES === shape);
    if (!own.length) continue;
    const geometry = treeGeometry(shape, conifers && !isBush ? 0.1 : crownFoot(isBush ? 1 : 9), conifers && !isBush);
    const mesh = new THREE.InstancedMesh(geometry, material, own.length);
    const spots = new Float32Array(own.length * 2);
    const [matrix, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
    own.forEach(([east, north, height, radius]: Tree, k) => {
      const [x, y] = [at[0] + east, at[1] + north];
      turn.setFromAxisAngle(up, (east * 12.9 + north * 78.2) % (2 * Math.PI));
      matrix.compose(new THREE.Vector3(x, ground.heightAt(x, y), -y), turn, new THREE.Vector3(radius, height, radius));
      mesh.setMatrixAt(k, matrix);
      spots.set([east / size + 0.5, north / size + 0.5], k * 2);
    });
    geometry.setAttribute('aGround', new THREE.InstancedBufferAttribute(spots, 2));
    mesh.customDepthMaterial = shadowMaterial;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    object.add(mesh);
  }
  return {
    object,
    dispose() {
      object.children.forEach(child => { (child as THREE.InstancedMesh).geometry.dispose(); (child as THREE.InstancedMesh).dispose(); });
      material.dispose();
      shadowMaterial.dispose();
      leaves.dispose();
    },
  };
}
