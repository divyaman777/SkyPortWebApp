/**
 * mounts.ts
 *
 * What carries a dish: steel frames on wheels that roll round a rail, and
 * columns with a turning head. Each mount has a part that stays (`fixed`) and a
 * part that turns (`turning`), drawn as it stands when the dish looks north (-z).
 */

import { midpoint, ring, type Point } from './assembly';
import { Kit, mix, type Outline } from './kit';
import { CONCRETE, DARK_GREY, GALVANISED, GLASS, LIGHT_GREY, OFF_WHITE, painted, RAIL_STEEL, sheeted, WHITE, type Surface } from './surfaces';

export interface Mount {
  fixed: Kit;
  turning: Kit;
}
export const newMount = (): Mount => ({ fixed: new Kit(), turning: new Kit() });

export const rectangle = (width: number, depth: number, [x, z]: readonly [number, number] = [0, 0]): Outline =>
  [[x - width / 2, z + depth / 2], [x + width / 2, z + depth / 2], [x + width / 2, z - depth / 2], [x - width / 2, z - depth / 2]];
export const polygon = (count: number, radius: number, start = 0): Outline =>
  ring(count, radius, 0, start).map(([x, , z]) => [x, z] as const).reverse();

/** Flat walls that lean: a cone with corners, like the base of a tower clad in panels. */
export function addFrustum(kit: Kit, surface: Surface, sides: number, [low, lowRadius]: readonly [number, number], [high, highRadius]: readonly [number, number], start = 0): void {
  for (let k = 0; k < sides; k++) {
    const at = (corner: number, r: number, y: number): Point => {
      const angle = start - (corner / sides) * 2 * Math.PI;
      return [Math.cos(angle) * r, y, Math.sin(angle) * r];
    };
    kit.quad(surface, at(k, lowRadius, low), at(k + 1, lowRadius, low), at(k + 1, highRadius, high), at(k, highRadius, high));
  }
}

// ─── Foundations ─────────────────────────────────────────────

export interface Track {
  radius: number;
  /** Width of the concrete ring. */
  width: number;
  /** Top of the rail above the ground. */
  height: number;
  /** Of the block in the middle that holds the pivot. */
  pivot: number;
}

/** A rail on a concrete ring, and the block in the middle that the frame turns about. */
export function addTrack(kit: Kit, { radius, width, height, pivot }: Track): void {
  const [inner, outer] = [radius - width / 2, radius + width / 2];
  const top = height - 0.24;
  kit.shell(CONCRETE, [[outer + 0.25, -1.5], [outer + 0.25, top * 0.35], [outer, top * 0.35], [outer, top], [inner, top], [inner, -1.5]], { sides: 96 });
  kit.shell(RAIL_STEEL, [[radius + 0.38, top], [radius + 0.38, top + 0.07], [radius + 0.2, top + 0.07], [radius + 0.2, height], [radius - 0.2, height], [radius - 0.2, top + 0.07], [radius - 0.38, top + 0.07], [radius - 0.38, top]], { sides: 96 });
  const bolts = Math.round((2 * Math.PI * radius) / 1.1);
  for (const [x, , z] of ring(bolts, radius)) kit.at([x, top + 0.08, z], -Math.atan2(z, x), () => kit.box(RAIL_STEEL, [0, 0, 0], [0.98, 0.06, 0.16]));
  kit.shell(CONCRETE, [[pivot, -1.5], [pivot, top + 0.4], [0, top + 0.4]], { sides: 40 });
}

/** Motors and wheels at one corner; it rolls along `heading` (radians, about the vertical). */
export function addBogie(kit: Kit, [x, , z]: Point, rail: number, { wheels, wheel, body, steel = WHITE }: { wheels: number; wheel: number; body: number; steel?: Surface }): void {
  const radius = Math.hypot(x, z);
  const spacing = wheel * 1.25;
  kit.at([0, 0, 0], -Math.atan2(z, x), () => {
    for (let k = 0; k < wheels; k++) {
      const turn = ((k - (wheels - 1) / 2) * spacing) / radius;
      kit.at([Math.cos(turn) * radius, rail + wheel / 2, Math.sin(turn) * radius], -turn, () => {
        kit.pipe(RAIL_STEEL, [-0.16, 0, 0], [0.16, 0, 0], wheel / 2, { sides: 20, isCapped: true });
        kit.pipe(DARK_GREY, [-0.5, 0, 0], [0.5, 0, 0], wheel * 0.16, { sides: 10, isCapped: true });
        for (const side of [-0.34, 0.34]) kit.box(steel, [side, wheel * 0.22, 0], [0.12, wheel * 1.02, wheel * 0.86]);
        kit.box(steel, [0, wheel * 0.68, 0], [0.8, wheel * 0.24, wheel * 1.1]);
        if (k % 2 === 0) {
          kit.pipe(painted('#5d7f95'), [0.75, wheel * 0.1, 0], [1.5, wheel * 0.1, 0], wheel * 0.2, { sides: 14, isCapped: true });
          kit.box(LIGHT_GREY, [0.62, wheel * 0.1, 0], [0.35, wheel * 0.5, wheel * 0.5]);
        }
      });
    }
    kit.box(steel, [radius, rail + wheel * 1.45, 0], [body, wheel * 0.7, spacing * wheels * 0.96]);
  });
}

// ─── The frame on wheels ─────────────────────────────────────

export interface AlidadeShape {
  /** Diameter of the rail and height of its top. */
  track: number;
  rail: number;
  /** Height of the axle that the dish tips around, and half the distance between its bearings. */
  axle: number;
  bearing: number;
  /** Width of the main members. */
  member: number;
  isRound?: boolean;
  /** Feet: four in a square, or six. */
  feet?: 4 | 6;
  wheels: number;
  wheel: number;
  /** Height of the platform between base and axle, as a share of the way up. */
  waist?: number;
  steel?: Surface;
  rails?: Surface;
  /** Side on which the stairs go up: 1 = east when the dish looks north. */
  stairs?: 1 | -1;
  /** Upright shafts under both bearings, with a lift or stairs inside: their width. */
  shaft?: number;
  /** Cabins on top of the bearings: their height. */
  bearingCabin?: number;
}

/** Two A-frames under the bearings, joined by a deck, on a square or hexagon of girders that rolls round the rail. */
export function alidade(shape: AlidadeShape): Mount {
  const { track, rail, axle, bearing, member, isRound = false, feet = 4, wheels, wheel, waist = 0.5, steel = WHITE, rails = steel, stairs = 1, shaft, bearingCabin } = shape;
  const { fixed, turning } = newMount();
  addTrack(fixed, { radius: track / 2, width: Math.max(2.2, track * 0.07), height: rail, pivot: track * 0.11 });
  const low = rail + wheel * 1.8 + member * 0.5;
  const line = (from: Point, to: Point, width: number) => (isRound ? turning.pipe(steel, from, to, width / 2, { sides: 14 }) : turning.bar(steel, from, to, width, width * 1.15));
  const radius = track / 2;
  const corners: Point[] = feet === 4 ? ring(4, radius, low, Math.PI / 4) : [0, 1, 2, 3, 4, 5].map(k => {
    const angle = Math.PI / 6 + (k * Math.PI) / 3;
    return [Math.cos(angle) * radius, low, Math.sin(angle) * radius] as Point;
  });
  const middle = low + (axle - low) * waist;
  corners.forEach((corner, k) => {
    addBogie(turning, corner, rail, { wheels, wheel, body: member * 1.3, steel });
    line(corner, corners[(k + 1) % feet], member);
    line(corner, [0, low, 0], member * 0.62);
  });
  turning.pipe(steel, [0, low - member, 0], [0, low + member, 0], track * 0.075, { sides: 24, isCapped: true });

  const decks: Point[] = [];
  for (const side of [-1, 1]) {
    const own = corners.filter(([x]) => Math.sign(x) === side && Math.abs(x) > 0.1).sort((a, b) => a[2] - b[2]);
    const [front, back] = [own[0], own[own.length - 1]];
    const top: Point = [side * bearing, axle - member * 1.1, 0];
    const head = (z: number): Point => [top[0], top[1], z * member * 1.1];
    line(front, head(-1), member);
    line(back, head(1), member);
    const [f, b] = [mix(front, head(-1), waist), mix(back, head(1), waist)];
    line(f, b, member * 0.7);
    const base = midpoint(front, back);
    line(base, f, member * 0.55);
    line(base, b, member * 0.55);
    line(midpoint(f, b), head(-0.4), member * 0.55);
    line(midpoint(f, b), head(0.4), member * 0.55);
    // The bearing's housing and the deck round it
    turning.box(steel, [side * bearing, axle - member * 0.7, 0], [member * 1.9, member * 1.5, member * 3.4]);
    turning.pipe(LIGHT_GREY, [side * (bearing - member * 0.8), axle, 0], [side * (bearing + member * 0.8), axle, 0], member * 0.95, { sides: 24, isCapped: true });
    turning.at([side * bearing, 0, 0], 0, () => turning.deck(GALVANISED, rails, rectangle(member * 4.4, member * 6.4), axle - member * 1.45));
    if (shaft) turning.box(steel, [side * bearing, (low + axle - member) / 2, 0], [shaft, axle - member - low, shaft * 1.25]);
    if (bearingCabin) addCabin(turning, [side * bearing, axle - member * 0.2, 0], [member * 3.4, bearingCabin, member * 4.4], { windows: 3, hasDoor: false, rib: 0 });
    decks.push(f, b);
  }
  // Front and back: the two sides are braced against each other
  const [lf, lb, rf, rb] = decks;
  for (const [left, right, z] of [[lf, rf, -1], [lb, rb, 1]] as const) {
    line(left, right, member * 0.75);
    const own = corners.filter(corner => Math.sign(corner[2]) === z).sort((a, b) => a[0] - b[0]);
    const [a, b] = [own[0], own[own.length - 1]];
    line(midpoint(a, b), left, member * 0.55);
    line(midpoint(a, b), right, member * 0.55);
    line(midpoint(left, right), [-bearing, axle - member * 1.4, z * member], member * 0.5);
    line(midpoint(left, right), [bearing, axle - member * 1.4, z * member], member * 0.5);
  }
  line(lf, rb, member * 0.45);
  line(rf, lb, member * 0.45);
  const deckOutline: Outline = [[lb[0], lb[2]], [rb[0], rb[2]], [rf[0], rf[2]], [lf[0], lf[2]]].map(([x, z]) => [x * 1.06, z * 1.06] as const);
  turning.deck(GALVANISED, rails, deckOutline, middle + member * 0.5);

  // The way up: from the base to the deck, and on to the bearing
  const run = Math.min(track * 0.2, Math.abs(rb[2]) - 0.6);
  const deckEdge = stairs * (Math.abs(rf[0]) * 1.06 + 0.75);
  flights([stairs * (Math.abs(corners[0][0]) + member), low, -run], [deckEdge, middle + member * 0.5, run], 1.05).forEach(([from, to]) => {
    turning.stair(GALVANISED, rails, from, to);
    turning.at([to[0], 0, to[2]], 0, () => turning.deck(GALVANISED, rails, rectangle(1.7, 1.8), to[1], { rails: to[2] > 0 ? [0] : [2] }));
    turning.bar(steel, [to[0], to[1] - 0.2, to[2]], [to[0] - stairs * member * 1.4, to[1] - 0.2, to[2]], 0.16);
  });
  turning.ladder(rails, [stairs * bearing + stairs * member * 1.4, middle + member * 0.5, member * 2.4], [stairs * bearing + stairs * member * 1.4, axle - member * 1.45, member * 2.4], [0, 0, 1], true);
  // The cable twister in the middle
  turning.pipe(LIGHT_GREY, [0, low, 0], [0, middle, 0], track * 0.032, { sides: 20 });
  return { fixed, turning };
}

/** Splits a climb into flights no steeper than a real stair, each turning back on the last. */
function flights(from: Point, to: Point, steepest: number): [Point, Point][] {
  const rise = to[1] - from[1];
  const run = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.ceil(rise / (run * steepest)) | 1);
  return Array.from({ length: count }, (_, k) => {
    const level = (share: number) => from[1] + rise * share;
    const [start, end] = k % 2 === 0 ? [from, to] : [to, from];
    const inwards = (share: number) => from[0] + (to[0] - from[0]) * share;
    return [[inwards(k / count), level(k / count), start[2]], [inwards((k + 1) / count), level((k + 1) / count), end[2]]] as [Point, Point];
  });
}

/** A room of sheet metal with a door, windows and an air conditioner. */
export function addCabin(kit: Kit, [x, y, z]: Point, [width, height, depth]: Point, { color = '#dcdedb', turn = 0, windows = 2, rib = 0.25, hasDoor = true }: { color?: string; turn?: number; windows?: number; rib?: number; hasDoor?: boolean } = {}): void {
  kit.at([x, y, z], turn, () => {
    kit.prism(sheeted(color, { width: 3, height: 12, rib, ribDepth: 0.35 }), rectangle(width, depth), 0, height, null);
    kit.prism(LIGHT_GREY, rectangle(width + 0.24, depth + 0.24), height, height + 0.18);
    for (let k = 0; k < windows; k++) kit.window(OFF_WHITE, [((k + 0.5) / windows - 0.5) * width, height * 0.58, depth / 2], [0, 0, 1], Math.min(1.3, width / windows * 0.5), Math.min(1.1, height * 0.36), { panes: 2 });
    if (hasDoor) kit.door(painted('#7b868c'), OFF_WHITE, [width / 2, 0, depth * 0.22], [1, 0, 0]);
    kit.box(LIGHT_GREY, [-width / 2 - 0.35, height * 0.4, 0], [0.7, 0.9, 1.1]);
    kit.pipe(DARK_GREY, [-width / 2 - 0.71, height * 0.4, 0], [-width / 2 - 0.73, height * 0.4, 0], 0.36, { sides: 16, isCapped: true });
  });
}

// ─── Columns ─────────────────────────────────────────────────

export interface ColumnShape {
  axle: number;
  /** Diameters at the ground and under the head. */
  foot: number;
  neck: number;
  /** Height at which the turning head begins. */
  head: number;
  /** Half the distance between the bearings. */
  bearing: number;
  arm: number;
  surface?: Surface;
  hasDoor?: boolean;
}

/** A steel or concrete column with a turning head: small and medium ground-station antennas. */
export function column({ axle, foot, neck, head, bearing, arm, surface = WHITE, hasDoor = true }: ColumnShape): Mount {
  const { fixed, turning } = newMount();
  fixed.prism(CONCRETE, polygon(8, foot * 1.05, Math.PI / 8), -1.5, 0.35);
  fixed.shell(surface, [[foot / 2 + 0.18, 0.35], [foot / 2 + 0.18, 0.47], [foot / 2, 0.47], [foot / 2, head * 0.3], [neck / 2, head * 0.72], [neck / 2, head - 0.25], [neck / 2 + 0.14, head - 0.25], [neck / 2 + 0.14, head]], { sides: 32 });
  for (const [x, , z] of ring(24, foot / 2 + 0.1)) fixed.box(DARK_GREY, [x, 0.52, z], [0.06, 0.1, 0.06]);
  if (hasDoor) {
    fixed.door(painted('#8b9498'), LIGHT_GREY, [0, 0.47, foot / 2 - 0.05], [0, 0, 1], Math.min(0.9, foot * 0.4), Math.min(2, head * 0.45));
    fixed.stair(GALVANISED, GALVANISED, [0, 0, foot / 2 + 1.1], [0, 0.47, foot / 2 + 0.4], 0.9);
  }
  turning.pipe(LIGHT_GREY, [0, head, 0], [0, head + arm * 0.4, 0], neck / 2 + 0.2, { sides: 32, isCapped: true });
  turning.box(surface, [0, head + arm * 0.8, 0], [bearing * 2 + arm, arm, neck * 1.05]);
  for (const side of [-1, 1]) {
    turning.bar(surface, [side * bearing, head + arm * 0.5, 0], [side * bearing, axle + arm * 0.2, 0], arm * 0.8, neck * 0.9, { up: [0, 0, 1] });
    turning.pipe(LIGHT_GREY, [side * (bearing - arm * 0.55), axle, 0], [side * (bearing + arm * 0.6), axle, 0], arm * 0.6, { sides: 20, isCapped: true });
  }
  // Drive and gearbox
  turning.box(LIGHT_GREY, [0, head + arm * 1.5, neck * 0.62], [bearing * 1.1, arm * 0.9, arm * 0.9]);
  turning.pipe(painted('#5d7f95'), [-bearing * 0.5, head + arm * 1.5, neck * 0.62 + arm * 0.75], [bearing * 0.5, head + arm * 1.5, neck * 0.62 + arm * 0.75], arm * 0.24, { sides: 14, isCapped: true });
  return { fixed, turning };
}

/** Windows in rows round a tower. */
export function addWindowRows(kit: Kit, radius: number, count: number, heights: readonly number[], [width, height]: readonly [number, number], frame: Surface = OFF_WHITE, skip: (k: number) => boolean = () => false): void {
  ring(count, radius).forEach(([x, , z], k) => {
    if (skip(k)) return;
    for (const y of heights) kit.window(frame, [x, y, z], [x / radius, 0, z / radius], width, height, { panes: 2, pane: GLASS });
  });
}
