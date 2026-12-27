/**
 * slit-hall.ts
 *
 * Turning buildings with upright walls and a flat roof, cut by a slit that
 * runs from the front over the roof: Subaru, the VLT, the NTT and others.
 * Drawn as they stand when they look north (-z).
 */

import * as THREE from 'three';
import type { Kit, Outline } from '../kit';
import { DARK_GREY, LIGHT_GREY, matt, type Surface } from '../surfaces';
import type { EnclosureParts } from './observatory';

const LINING = matt('#9a9ea0');

/** Walls along a path that runs counter-clockwise on a map when seen from outside. */
export function addWalls(kit: Kit, surface: Surface, path: Outline, low: number, high: number | ((z: number) => number)): void {
  const top = typeof high === 'number' ? () => high : high;
  for (let k = 0; k + 1 < path.length; k++) {
    const [[x0, z0], [x1, z1]] = [path[k], path[k + 1]];
    kit.quad(surface, [x0, low, z0], [x1, low, z1], [x1, top(z1), z1], [x0, top(z0), z0]);
  }
}

export interface SlitHall {
  /** The east half of the plan, from the front edge of the slit round to its back edge. */
  half: Outline;
  low: number;
  high: number;
  /** How much the roof falls from the front edge to the back edge. */
  fall?: number;
  skin: Surface;
  roof: Surface;
  /** The opening in the roof ends here, metres behind the middle. */
  roofEnd: number;
  /** Height of the door sill above `low`. */
  sill?: number;
}

export const mirrored = (path: Outline): Outline => path.map(([x, z]) => [-x, z] as const);

/** Walls, roof, lining and the frame of the slit. */
export function addSlitHall({ turning, opened }: EnclosureParts, { half, low, high, fall = 0, skin, roof, roofEnd, sill = 0 }: SlitHall): void {
  const east = [...half].reverse();
  const west = mirrored(half);
  const [slit, front] = half[0];
  const [, back] = half[half.length - 1];
  const rear: Outline = [west[west.length - 1], east[0]];
  const top = (z: number) => high - (fall * (z - front)) / (back - front);
  const tilted = new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, -fall / (back - front)).setPosition(0, top(0), 0);
  for (const path of [east, west, rear]) {
    addWalls(turning, skin, path, low, top);
    addWalls(opened, LINING, [...path].reverse(), low, top);
  }
  const middle: Outline = [[-slit, back], [slit, back], [slit, roofEnd], [-slit, roofEnd]];
  for (const outline of [east, west, middle]) {
    turning.within(tilted, kit => kit.plate(roof, outline, 0));
    opened.within(tilted, kit => kit.underside(LINING, outline, -0.05));
  }
  if (sill) addWalls(turning, skin, [[slit, front], [-slit, front]], low, low + sill);
  // Steel columns and trusses behind the lining
  for (const path of [half, west]) {
    path.forEach(([x, z], k) => {
      if (k % 2 === 0) opened.bar(LIGHT_GREY, [x * 0.965, low, z * 0.965], [x * 0.965, top(z) - 0.1, z * 0.965], 0.35);
    });
    for (const share of [0.25, 0.5, 0.75]) opened.chain(LIGHT_GREY, path.map(([x, z]) => [x * 0.965, low + (top(z) - low) * share, z * 0.965]), 0.22);
  }
  for (const side of [-1, 1]) {
    turning.bar(DARK_GREY, [side * (slit + 0.2), low, front], [side * (slit + 0.2), high, front], 0.4, 0.6, { up: [0, 0, 1] });
    turning.bar(DARK_GREY, [side * (slit + 0.2), high + 0.15, front], [side * (slit + 0.2), top(roofEnd) + 0.15, roofEnd], 0.4, 0.4);
  }
}

/** Sheets of glass-like dark slots between slats, one above the other, on a wall. */
export function addLouvreColumn(kit: Kit, slat: Surface, inside: Surface, [x, z]: readonly [number, number], width: number, [low, high]: readonly [number, number], count: number): void {
  const reach = Math.hypot(x, z);
  const pitch = (high - low) / count;
  for (let k = 0; k < count; k++) kit.louvres(slat, inside, [x, low + pitch * (k + 0.5), z], [x / reach, 0, z / reach], width, pitch * 0.86, 5);
}

/** A level ledge between two outlines of as many corners each, both clockwise on a map. */
export function addTerrace(kit: Kit, surface: Surface, inner: Outline, outer: Outline, y: number): void {
  inner.forEach(([x0, z0], k) => {
    const next = (k + 1) % inner.length;
    const [[x1, z1], [x2, z2], [x3, z3]] = [inner[next], outer[next], outer[k]];
    kit.quad(surface, [x0, y, z0], [x1, y, z1], [x2, y, z2], [x3, y, z3]);
  });
}
