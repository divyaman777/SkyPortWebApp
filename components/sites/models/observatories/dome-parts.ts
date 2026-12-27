/**
 * dome-parts.ts
 *
 * Shells, slits, shutters and walkways of round domes. A dome is drawn as it
 * stands when it looks north (-z), with the middle of its ball at the origin.
 * Angles along the slit start at the front horizon: 90 degrees is overhead and
 * 180 the horizon behind.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import type { Kit, Outline } from '../kit';
import { sheeted, type Sheets, type Surface } from '../surfaces';

const DEGREE = Math.PI / 180;

export interface Slit {
  width: number;
  /** Where the opening begins and ends, degrees from the front horizon over the top. */
  from: number;
  to: number;
}

const onBall = (radius: number, x: number, angle: number): Point => {
  const r = Math.sqrt(Math.max(0, radius * radius - x * x));
  return [x, Math.sin(angle) * r, -Math.cos(angle) * r];
};

/** Texture coordinates for gores: metres round the equator from the first seam, metres up towards the top. */
const goreTexture = (radius: number, side: number, firstSeam: number) => (_: number, __: number, [x, y, z]: Point): readonly [number, number] => {
  const turn = (side > 0 ? Math.atan2(z, x) : Math.atan2(-z, -x) + Math.PI) - firstSeam;
  return [turn * radius, Math.asin(Math.max(-1, Math.min(1, y / radius))) * radius];
};

/** Cladding cut into `gores` equal slices of the ball. */
export const goredSkin = (color: string, radius: number, gores: number, sheets: Omit<Sheets, 'width'>): Surface =>
  sheeted(color, { width: (2 * Math.PI * radius) / gores, ...sheets });

interface BandShape {
  /** From side to side, metres. */
  x: readonly [number, number];
  /** Along the slit, degrees. */
  angles: readonly [number, number];
  across?: number;
  isInside?: boolean;
}

/** A strip of the ball between two upright planes. */
export function addBand(kit: Kit, surface: Surface, radius: number, { x: [x0, x1], angles: [from, to], across = 6, isInside = false }: BandShape): void {
  const up = Math.max(2, Math.round((to - from) / 4));
  kit.sheet(surface, (u, v) => onBall(radius, isInside ? x0 + (x1 - x0) * u : x1 + (x0 - x1) * u, (from + (to - from) * v) * DEGREE),
    across, up, (u, v) => [u * (x1 - x0), (from + (to - from) * v) * DEGREE * radius]);
}

/** The ball above its equator, with the slit cut out. */
export function addBall(kit: Kit, surface: Surface, radius: number, { width, from, to }: Slit, { isInside = false, firstSeam = 0 }: { isInside?: boolean; firstSeam?: number } = {}): void {
  const edge = Math.asin(width / 2 / radius);
  for (const side of [-1, 1]) {
    const runsBack = (side > 0) !== isInside;
    kit.sheet(surface, (u, v) => onBall(radius, side * radius * Math.sin(edge + (Math.PI / 2 - edge) * v), (runsBack ? u : 1 - u) * Math.PI),
      48, 14, goreTexture(radius, side, firstSeam));
  }
  const x = [-width / 2, width / 2] as const;
  if (from > 0) addBand(kit, surface, radius, { x, angles: [0, from], isInside });
  if (to < 180) addBand(kit, surface, radius, { x, angles: [to, 180], isInside });
}

/** The [radius, height] outline of the ball below its equator, from the foot upwards. */
export const lowerBall = (radius: number, foot: number, steps = 8): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const y = foot * (1 - k / steps);
    return [Math.sqrt(radius * radius - y * y), y];
  });

interface ArchShape {
  /** Its middle, metres from the middle of the slit. */
  x: number;
  width: number;
  /** Inner and outer radius. */
  inner: number;
  outer: number;
  angles: readonly [number, number];
}

/** A curved box beam beside the slit, or a shutter with visible thickness. */
export function addArch(kit: Kit, surface: Surface, { x, width, inner, outer, angles: [from, to] }: ArchShape): void {
  const up = Math.max(3, Math.round((to - from) / 4));
  const angle = (v: number) => (from + (to - from) * v) * DEGREE;
  const at = (side: number, r: number, v: number): Point => [x + side * (width / 2), Math.sin(angle(v)) * r, -Math.cos(angle(v)) * r];
  const mean = (inner + outer) / 2;
  const texture = (across: number) => (u: number, v: number): readonly [number, number] => [u * across, angle(v) * mean];
  const depth = outer - inner;
  kit.sheet(surface, (u, v) => at(1 - 2 * u, outer, v), 1, up, texture(width));
  kit.sheet(surface, (u, v) => at(2 * u - 1, inner, v), 1, up, texture(width));
  kit.sheet(surface, (u, v) => at(1, inner + depth * u, v), 1, up, texture(depth));
  kit.sheet(surface, (u, v) => at(-1, outer - depth * u, v), 1, up, texture(depth));
  for (const [v, isStart] of [[0, true], [1, false]] as const) {
    const corners = [at(1, inner, v), at(-1, inner, v), at(-1, outer, v), at(1, outer, v)] as const;
    if (isStart) kit.quad(surface, corners[0], corners[1], corners[2], corners[3]);
    else kit.quad(surface, corners[3], corners[2], corners[1], corners[0]);
  }
}

/** A row of rungs between two hand rails up along an arch. */
export function addArchLadder(kit: Kit, rail: Surface, x: number, radius: number, [from, to]: readonly [number, number]): void {
  const at = (side: number, degrees: number, lift = 0): Point => {
    const angle = degrees * DEGREE;
    return [x + side, Math.sin(angle) * (radius + lift), -Math.cos(angle) * (radius + lift)];
  };
  const steps = Math.round((to - from) / 6);
  const degrees = Array.from({ length: steps + 1 }, (_, k) => from + ((to - from) * k) / steps);
  for (const side of [-0.35, 0.35]) {
    kit.chain(rail, degrees.map(d => at(side, d, 0.95)), 0.05);
    degrees.forEach(d => kit.bar(rail, at(side, d), at(side, d, 0.95), 0.045, 0.045, { isOpen: true }));
  }
  const rungs = Math.round(((to - from) * DEGREE * radius) / 0.45);
  for (let k = 0; k <= rungs; k++) {
    const d = from + ((to - from) * k) / rungs;
    kit.bar(rail, at(-0.35, d, 0.08), at(0.35, d, 0.08), 0.05, 0.05, { isOpen: true });
  }
}

/** A closed ring of box section. */
export function addRing(kit: Kit, surface: Surface, [inner, outer]: readonly [number, number], [low, high]: readonly [number, number], sides = 72): void {
  kit.shell(surface, [[outer, low], [outer, high], [inner, high], [inner, low], [outer, low]], { sides });
}

export const circle = (count: number, radius: number, y: number, start = 0): Point[] =>
  Array.from({ length: count }, (_, k) => {
    const angle = start + (k / count) * 2 * Math.PI;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });

/** From the foot of a round wall: a point on it and its level direction, `bearing` degrees clockwise from the north. */
export function onRound(radius: number, bearing: number, y = 0): { at: Point; out: Point } {
  const [x, z] = [Math.sin(bearing * DEGREE), -Math.cos(bearing * DEGREE)];
  return { at: [x * radius, y, z * radius], out: [x, 0, z] };
}

/** Corners counter-clockwise on a map, the first at a bearing in degrees. */
export const bearingPolygon = (count: number, radius: number, first: number): Outline =>
  Array.from({ length: count }, (_, k) => onRound(radius, first - (k * 360) / count).at).map(([x, , z]) => [x, z] as const);

/** Builds on a wall as if it stood in the north: -z points outwards, x along growing bearings. */
export const onWall = (kit: Kit, bearing: number, build: (kit: Kit) => void): Kit => kit.at([0, 0, 0], -bearing * DEGREE, build);
export const OUTWARDS: Point = [0, 0, -1];

/** A piece of a ring of box section between two bearings, degrees clockwise from the north. */
export function addArc(kit: Kit, surface: Surface, [inner, outer]: readonly [number, number], [low, high]: readonly [number, number], [from, to]: readonly [number, number]): void {
  const [start, sweep] = [(from - 90) * DEGREE, (to - from) * DEGREE];
  kit.shell(surface, [[outer, low], [outer, high], [inner, high], [inner, low], [outer, low]], { start, sweep, sides: Math.max(2, Math.round((to - from) / 4)) });
  const corner = (bearing: number, radius: number, y: number) => onRound(radius, bearing, y).at;
  kit.quad(surface, corner(from, inner, low), corner(from, outer, low), corner(from, outer, high), corner(from, inner, high));
  kit.quad(surface, corner(to, outer, low), corner(to, inner, low), corner(to, inner, high), corner(to, outer, high));
}

/** A long row of panes that follows a round wall, in one frame. */
export function addWindowBand(kit: Kit, frame: Surface, panes: readonly Surface[], radius: number, bearings: readonly [number, number], [low, high]: readonly [number, number]): void {
  const [from, to] = bearings;
  const count = Math.max(1, Math.round(((to - from) * DEGREE * radius) / 1.1));
  const step = (to - from) / count;
  const rim = 0.16;
  addArc(kit, frame, [radius - 0.05, radius + 0.24], [low - rim, low], bearings);
  addArc(kit, frame, [radius - 0.05, radius + 0.24], [high, high + rim], bearings);
  const ends = (rim / radius) / DEGREE;
  for (const bearing of [from - ends, to]) addArc(kit, frame, [radius - 0.05, radius + 0.24], [low - rim, high + rim], [bearing, bearing + ends]);
  for (let k = 0; k < count; k++) {
    const [a, b] = [onRound(radius + 0.04, from + step * k).at, onRound(radius + 0.04, from + step * (k + 1)).at];
    // Clockwise on a map runs to the left for someone who stands outside
    kit.quad(panes[k % panes.length], [b[0], low, b[2]], [a[0], low, a[2]], [a[0], high, a[2]], [b[0], high, b[2]]);
    if (k) kit.bar(frame, [a[0], low, a[2]], [a[0], high, a[2]], 0.1, 0.1, { isOpen: true });
  }
}

/** A walkway round a building on brackets, with its railing. */
export function addWalkway(kit: Kit, deck: Surface, rail: Surface, [inner, outer]: readonly [number, number], y: number, count = Math.round(outer * 2.4)): void {
  addRing(kit, deck, [inner, outer], [y - 0.18, y]);
  kit.railing(rail, circle(count, outer - 0.08, y), { isClosed: true, spacing: 3 });
  circle(Math.round(count / 2), 1, 0).forEach(([c, , s]) => kit.bar(deck, [c * inner, y - 1.1, s * inner], [c * (outer - 0.2), y - 0.2, s * (outer - 0.2)], 0.09, 0.09, { isOpen: true }));
}

/** A rectangle with rounded corners, counter-clockwise on a map. */
export function roundedRectangle([west, east]: readonly [number, number], [north, south]: readonly [number, number], corner: number, steps = 6): Outline {
  const middles = [[east - corner, north + corner, -90], [west + corner, north + corner, -180], [west + corner, south - corner, -270], [east - corner, south - corner, -360]] as const;
  return middles.flatMap(([x, z, start]) => Array.from({ length: steps + 1 }, (_, k) => {
    const angle = (start + 90 - (k / steps) * 90) * DEGREE;
    return [x + Math.cos(angle) * corner, z + Math.sin(angle) * corner] as const;
  }));
}

/** Outline of a piece of a ring on the north side, half as wide as `reach` radians on either hand. */
export function ringSector(inner: number, outer: number, reach: number, steps = 14): Outline {
  const along = (radius: number) => Array.from({ length: steps + 1 }, (_, k): [number, number] => {
    const angle = reach * (1 - (2 * k) / steps);
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
  });
  return [...along(outer), ...along(inner).reverse()];
}

/** An upright outline of [z, height] corners, stretched from west to east. */
export function addProfile(kit: Kit, surface: Surface, profile: readonly (readonly [z: number, y: number])[], [west, east]: readonly [number, number]): void {
  const corners = profile.map(([z, y]) => new THREE.Vector2(z, y));
  // Counter-clockwise as seen from the west, where z runs to the right
  const outline = THREE.ShapeUtils.isClockWise(corners) ? corners.reverse() : corners;
  outline.forEach((a, k) => {
    const b = outline[(k + 1) % outline.length];
    kit.quad(surface, [west, a.y, a.x], [east, a.y, a.x], [east, b.y, b.x], [west, b.y, b.x]);
  });
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, []).map(face => face.map(k => outline[k]))) {
    kit.triangle(surface, [west, a.y, a.x], [west, b.y, b.x], [west, c.y, c.x]);
    kit.triangle(surface, [east, a.y, a.x], [east, c.y, c.x], [east, b.y, b.x]);
  }
}
