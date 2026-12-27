/**
 * Someone of the pad crew, 1.75 m tall in boots and hard hat, to show how big
 * everything is. Each garment is a soft union of rounded limbs, turned into a
 * mesh where that union ends, so shoulders, elbows and knees flow like cloth.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = readonly [x: number, y: number, z: number];

/** A limb from `a` to `b`, thinner or thicker at its ends; `flat` presses it from front to back. */
interface Limb { a: Point; b: Point; from: number; to?: number; flat?: number }

interface Garment {
  hex: string;
  limbs: readonly Limb[];
  /** How far neighbouring limbs melt into each other, metres. */
  blend: number;
  /** Nothing of it below or above this. */
  floor?: number;
  ceiling?: number;
  /** Depth of its creases, metres. */
  folds?: number;
}

const CELL = 0.019;

/** Mirrored on the other side of the body. */
const pair = (limb: Limb): Limb[] => [limb, { ...limb, a: [-limb.a[0], limb.a[1], limb.a[2]], b: [-limb.b[0], limb.b[1], limb.b[2]] }];

const TORSO: readonly Limb[] = [
  { a: [-0.055, 1.02, 0], b: [0.055, 1.02, 0], from: 0.125, flat: 0.85 },
  { a: [-0.045, 1.12, 0], b: [-0.05, 1.25, 0], from: 0.128, flat: 0.86 },
  { a: [0.045, 1.12, 0], b: [0.05, 1.25, 0], from: 0.128, flat: 0.86 },
  { a: [-0.065, 1.3, -0.005], b: [0.065, 1.3, -0.005], from: 0.13, flat: 0.82 },
  { a: [-0.12, 1.41, -0.01], b: [0.12, 1.41, -0.01], from: 0.075 },
];

const GARMENTS: readonly Garment[] = [
  { hex: '#2b2724', blend: 0.03, floor: 0, limbs: [...pair({ a: [0.115, 0.045, -0.04], b: [0.135, 0.035, 0.14], from: 0.052, to: 0.045 }), ...pair({ a: [0.115, 0.05, -0.03], b: [0.112, 0.2, -0.02], from: 0.052, to: 0.056 })] },
  { hex: '#33415a', blend: 0.05, floor: 0.09, folds: 0.004, limbs: [
    ...pair({ a: [0.112, 0.12, -0.02], b: [0.105, 0.48, 0.012], from: 0.068, to: 0.07 }), ...pair({ a: [0.105, 0.48, 0.012], b: [0.085, 0.86, 0], from: 0.07, to: 0.092 }),
    { a: [-0.05, 0.95, 0], b: [0.05, 0.95, 0], from: 0.122, flat: 0.88 },
  ] },
  { hex: '#8a98a6', blend: 0.045, floor: 0.92, folds: 0.004, limbs: [
    ...TORSO, ...pair({ a: [0.185, 1.4, -0.01], b: [0.25, 1.14, -0.025], from: 0.062, to: 0.052 }), ...pair({ a: [0.25, 1.14, -0.025], b: [0.265, 0.9, 0.04], from: 0.05, to: 0.038 }),
    { a: [0, 1.43, -0.01], b: [0, 1.485, 0], from: 0.07 },
  ] },
  // High-visibility vest over the shirt
  { hex: '#c3cf35', blend: 0.04, floor: 0.96, ceiling: 1.475, folds: 0.003, limbs: TORSO.map(limb => ({ ...limb, from: limb.from + 0.013 })) },
  ...[1.04, 1.2].map(height => ({ hex: '#c9cdca', blend: 0.04, floor: height, ceiling: height + 0.05, folds: 0.003, limbs: TORSO.map(limb => ({ ...limb, from: limb.from + 0.017 })) })),
  { hex: '#a9714f', blend: 0.022, limbs: [
    { a: [0, 1.46, 0], b: [0, 1.56, 0.012], from: 0.052 }, { a: [0, 1.655, 0.002], b: [0, 1.6, 0.03], from: 0.083, to: 0.058 },
    { a: [0, 1.625, 0.09], b: [0, 1.605, 0.1], from: 0.011, to: 0.015 }, ...pair({ a: [0.08, 1.63, 0], b: [0.081, 1.61, 0], from: 0.013 }),
    ...pair({ a: [0.266, 0.89, 0.044], b: [0.262, 0.8, 0.062], from: 0.03, to: 0.034 }), ...pair({ a: [0.262, 0.79, 0.064], b: [0.255, 0.72, 0.07], from: 0.027, to: 0.018 }), ...pair({ a: [0.25, 0.83, 0.08], b: [0.236, 0.775, 0.1], from: 0.014, to: 0.011 }),
  ] },
  { hex: '#f1f2ef', blend: 0.012, floor: 1.665, limbs: [{ a: [0, 1.682, -0.014], b: [0, 1.682, 0.014], from: 0.116 }] },
  { hex: '#f1f2ef', blend: 0.01, floor: 1.664, ceiling: 1.682, limbs: [{ a: [0, 1.672, -0.012], b: [0, 1.672, 0.04], from: 0.13 }] },
];

function distanceTo({ a, b, from, to = from, flat = 1 }: Limb, x: number, y: number, z: number): number {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const along = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * along, py - dy * along, (pz - dz * along) / flat) - (from + (to - from) * along);
}

function garmentDistance({ limbs, blend, floor = -1, ceiling = 9, folds = 0 }: Garment) {
  return (x: number, y: number, z: number): number => {
    let nearest = 1;
    for (const limb of limbs) {
      const d = distanceTo(limb, x, y, z);
      const mix = Math.max(0, blend - Math.abs(nearest - d)) / blend;
      nearest = Math.min(nearest, d) - (mix * mix * blend) / 4;
    }
    const crease = folds * Math.sin(y * 46 + 9 * Math.abs(x) + 2.4 * Math.sin(z * 31 + x * 23)) * Math.sin(y * 17 + z * 12);
    return Math.max(nearest + crease, floor - y, y - ceiling);
  };
}

/** Mesh of the zero surface: one corner in every cell it passes through (surface nets). */
function meshOf(garment: Garment): THREE.BufferGeometry {
  const distance = garmentDistance(garment);
  const reach = garment.limbs.flatMap(({ a, b, from, to = from }) => {
    const r = Math.max(from, to) + 0.03;
    return [a, b].flatMap(([x, y, z]) => [new THREE.Vector3(x - r, y - r, z - r), new THREE.Vector3(x + r, y + r, z + r)]);
  });
  const { min, max } = new THREE.Box3().setFromPoints(reach);
  const [nx, ny, nz] = [max.x - min.x, max.y - min.y, max.z - min.z].map(size => Math.ceil(size / CELL) + 1);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = distance(min.x + i * CELL, min.y + j * CELL, min.z + k * CELL);

  const corners = new Int32Array(field.length).fill(-1);
  const [position, normal, index]: [number[], number[], number[]] = [[], [], []];
  const steps = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const cell = at(i, j, k);
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [du, dv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const start = cell + du * steps[u] + dv * steps[v];
        const [d0, d1] = [field[start], field[start + steps[axis]]];
        if (d0 < 0 === d1 < 0) continue;
        sum[axis] += d0 / (d0 - d1);
        sum[u] += du;
        sum[v] += dv;
        crossings++;
      }
    }
    if (!crossings) continue;
    corners[cell] = position.length / 3;
    const [x, y, z] = [min.x + (i + sum[0] / crossings) * CELL, min.y + (j + sum[1] / crossings) * CELL, min.z + (k + sum[2] / crossings) * CELL];
    position.push(x, y, z);
    const e = CELL * 0.6;
    normal.push(...new THREE.Vector3(distance(x + e, y, z) - distance(x - e, y, z), distance(x, y + e, z) - distance(x, y - e, z), distance(x, y, z + e) - distance(x, y, z - e)).normalize().toArray());
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const cell = at(i, j, k);
    for (let axis = 0; axis < 3; axis++) {
      const isInside = field[cell] < 0;
      if (isInside === field[cell + steps[axis]] < 0) continue;
      const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
      const [a, b, c, d] = [corners[cell - u - v], corners[cell - v], corners[cell], corners[cell - u]];
      index.push(...(isInside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  const colour = new THREE.Color(garment.hex);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(position.map((_, k) => [colour.r, colour.g, colour.b][k % 3]), 3));
  return geometry.setIndex(index);
}

const CLOTH = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });

export function buildPerson(): THREE.Mesh {
  const garments = GARMENTS.map(meshOf);
  const person = new THREE.Mesh(mergeGeometries(garments), CLOTH);
  garments.forEach(garment => garment.dispose());
  person.castShadow = person.receiveShadow = true;
  return person;
}
