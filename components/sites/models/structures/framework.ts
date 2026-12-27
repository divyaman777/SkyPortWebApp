/** Upright frameworks of steel: legs, rings of beams, braces, floors. What most towers at a launch pad are made of. */

import type { Point } from '../assembly';
import { mix, type Kit, type Outline } from '../kit';
import type { Surface } from '../surfaces';

/** `peaks` rise from both legs to the middle of the beam above, `dips` hang from both legs to the middle of the beam below. */
export type Bracing = 'crossed' | 'peaks' | 'dips' | 'zigzag' | 'none';

export interface Framework {
  /** Where the legs are at a height, going round. */
  legsAt: (y: number) => Point[];
  /** Heights of the beams that tie the legs together, from the foot up. */
  levels: readonly number[];
  leg: number;
  beam: number;
  brace?: number;
  bracing: Bracing;
  /** Round legs and braces instead of rolled sections. */
  isTubular?: boolean;
}

/** Legs evenly spaced on a circle that narrows from `foot` to `top`. */
export const taperingLegs = (count: number, height: number, foot: number, top: number, turn = 0) => (y: number): Point[] =>
  Array.from({ length: count }, (_, k) => {
    const [angle, radius] = [turn + (k / count) * 2 * Math.PI, foot + ((top - foot) * y) / height];
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });

/** Four upright legs on the corners of a rectangle. */
export const uprightLegs = (width: number, depth: number) => (y: number): Point[] =>
  [[-width / 2, y, depth / 2], [width / 2, y, depth / 2], [width / 2, y, -depth / 2], [-width / 2, y, -depth / 2]];

export function addFramework(kit: Kit, steel: Surface, { legsAt, levels, leg, beam, brace = beam * 0.8, bracing, isTubular = false }: Framework): void {
  const strut = (from: Point, to: Point, size: number) => {
    if (isTubular) kit.pipe(steel, from, to, size / 2, { sides: 10 });
    else kit.girder(steel, from, to, size * 0.75, size);
  };
  const [foot, top] = [legsAt(levels[0]), legsAt(levels[levels.length - 1])];
  foot.forEach((point, k) => (isTubular ? kit.pipe(steel, point, top[k], leg / 2, { sides: 14 }) : kit.bar(steel, point, top[k], leg)));
  levels.forEach((y, level) => {
    const here = legsAt(y);
    const above = level + 1 < levels.length ? legsAt(levels[level + 1]) : null;
    here.forEach((corner, k) => {
      const next = (k + 1) % here.length;
      if (level > 0) strut(corner, here[next], beam);
      if (!above) return;
      if (bracing === 'crossed') {
        strut(corner, above[next], brace);
        strut(here[next], above[k], brace);
      } else if (bracing === 'peaks') {
        const middle = mix(above[k], above[next], 0.5);
        strut(corner, middle, brace);
        strut(here[next], middle, brace);
      } else if (bracing === 'dips') {
        const middle = mix(corner, here[next], 0.5);
        strut(above[k], middle, brace);
        strut(above[next], middle, brace);
      } else if (bracing === 'zigzag') {
        if ((level + k) % 2) strut(corner, above[next], brace);
        else strut(here[next], above[k], brace);
      }
    });
  });
}

/** A rectangle around the axis, counter-clockwise as seen on a map. */
export const rectangle = (width: number, depth: number, [x, z]: readonly [number, number] = [0, 0]): Outline =>
  [[x - width / 2, z + depth / 2], [x + width / 2, z + depth / 2], [x + width / 2, z - depth / 2], [x - width / 2, z - depth / 2]];

/** Flights that turn back at every level, in a well `width` long beside `x`. */
export function addStairs(kit: Kit, steel: Surface, rail: Surface, levels: readonly number[], { x, z, length, width = 1 }: { x: number; z: number; length: number; width?: number }): void {
  for (let k = 0; k + 1 < levels.length; k++) {
    const [low, high] = [levels[k], levels[k + 1]];
    const half = (low + high) / 2;
    kit.stair(steel, rail, [x, low, z - length / 2], [x, half, z + length / 2], width);
    kit.box(steel, [x + width * 0.55, half - 0.05, z + length / 2 + 0.5], [width * 2.1, 0.1, 1]);
    kit.stair(steel, rail, [x + width * 1.1, half, z + length / 2], [x + width * 1.1, high, z - length / 2], width);
  }
}

/** A covered bridge: floor, roof, frames, and walls with a band of windows. */
export function addWalkway(kit: Kit, { frame, wall, pane }: { frame: Surface; wall: Surface; pane: Surface | null }, from: Point, to: Point, { width, height, bay = 3 }: { width: number; height: number; bay?: number }): void {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const rise = Math.asin(Math.max(-1, Math.min(1, (to[1] - from[1]) / Math.max(length, 1e-3))));
  kit.at(from, Math.atan2(-(to[2] - from[2]), to[0] - from[0]), inner => {
    const slope = Math.tan(rise);
    const at = (x: number, y: number, z: number): Point => [x, y + x * slope, z];
    const w = width / 2;
    const quadPair = (surface: Surface, y0: number, y1: number, inset = 0) => {
      inner.quad(surface, at(0, y0, w - inset), at(length, y0, w - inset), at(length, y1, w - inset), at(0, y1, w - inset));
      inner.quad(surface, at(length, y0, -w + inset), at(0, y0, -w + inset), at(0, y1, -w + inset), at(length, y1, -w + inset));
    };
    const [sill, head] = [height * 0.42, height * 0.8];
    quadPair(wall, 0, sill);
    if (pane) quadPair(pane, sill, head, 0.08);
    quadPair(wall, head, height);
    inner.quad(wall, at(0, height, w), at(length, height, w), at(length, height, -w), at(0, height, -w));
    inner.quad(frame, at(0, 0, -w), at(length, 0, -w), at(length, 0, w), at(0, 0, w));
    inner.quad(wall, at(length, 0, w), at(length, 0, -w), at(length, height, -w), at(length, height, w));
    const bays = Math.max(1, Math.round(length / bay));
    for (let k = 0; k <= bays; k++) {
      const x = (length * k) / bays;
      for (const side of [-1, 1]) inner.bar(frame, at(x, 0, side * (w + 0.04)), at(x, height, side * (w + 0.04)), 0.16, 0.16, { isOpen: true });
      inner.bar(frame, at(x, -0.12, -w), at(x, -0.12, w), 0.2, 0.26, { isOpen: true });
    }
    for (const side of [-1, 1]) inner.girder(frame, at(0, -0.25, side * w * 0.8), at(length, -0.25, side * w * 0.8), 0.25, 0.5);
  });
}
