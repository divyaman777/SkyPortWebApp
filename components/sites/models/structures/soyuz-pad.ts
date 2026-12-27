/**
 * soyuz-pad.ts
 *
 * The launch system of the R-7 rockets, alike in Baikonur, Plesetsk and Vostochny.
 * The rocket does not stand: it hangs by its waist from four arms over a round
 * opening, with its engines below the deck. Arms, masts and the two halves of the
 * service gantry swing back about their feet.
 *
 * The opening is 15 m wide (published). Everything else is scaled from NASA's
 * photo of Site 31 on 21 October 2012, taken along the rails with a lens of known
 * focal length: the heights fit the published lengths of the rocket within 2 %.
 *
 * The rocket's axis is the origin, its rails come in from +z, the flame pit opens
 * towards -z, and the gantry halves lie to either side.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit, mix, type Outline } from '../kit';
import { DARK_GREY, GALVANISED, LIGHT_GREY, painted, RAIL_STEEL, sheeted, type Surface } from '../surfaces';
import { rectangle } from './framework';

export interface SoyuzPadSpec {
  kind: 'soyuz-pad';
  /** Everything from side to side, the lowered gantry included: mapped buildings and trees keep clear of it. */
  width: number;
  /** From the rocket's axis to the edge of the deck: towards the pit, towards the rails, and to both sides. */
  deck: { front: number; back: number; side: number };
  paint: 'green' | 'blue' | 'azure';
  /** Vostochny has a tower on rails instead. */
  hasGantry?: boolean;
  /** Small buildings on the deck: middle x and z, width, depth, height. */
  huts?: [x: number, z: number, width: number, depth: number, height: number][];
}

/** The deck stands a little above the ground around it. */
export const SOYUZ_DECK = 0.7;
/** From the deck down to the nozzles: the rocket's waist, 19.6 m above them, is held 12.5 m above the deck. */
const HANGS_BELOW_DECK = 7.1;
export const SOYUZ_FOOT = SOYUZ_DECK - HANGS_BELOW_DECK;

const OPENING = 7.5;
const DECK_THICKNESS = 1.6;
const PIT_FLOOR = -27;
const CORNER_CUT = 5;
const WAIST = 12.9;
const ARC = 24;

interface Paints { steel: Surface; machine: Surface; strut: Surface; accent: Surface }
const YELLOW = painted('#d8ab35');
const PAINTS: Record<SoyuzPadSpec['paint'], Paints> = {
  green: { steel: painted('#3c5230'), machine: painted('#1d4638'), strut: painted('#c98b35'), accent: YELLOW },
  blue: { steel: painted('#33468f'), machine: painted('#2a3a78'), strut: painted('#8f96a8'), accent: YELLOW },
  azure: { steel: painted('#2c8fc0'), machine: painted('#2380b4'), strut: painted('#9aa7af'), accent: painted('#d9d5bd') },
};

const arc = (radius: number, from: number, to: number, y: number, steps = ARC): Point[] =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const angle = from + ((to - from) * k) / steps;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
const flat = (points: readonly Point[]): Outline => points.map(([x, , z]) => [x, z] as const);

/** A plate standing on edge: `outline` in distance and height, counter-clockwise; it reaches across from `near` to `far`. */
function addSidePlate(kit: Kit, surface: Surface, outline: readonly (readonly [number, number])[], near: number, far: number): void {
  const onMap: Outline = outline.map(([out, up]) => [out, -up] as const);
  kit.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), inner => inner.prism(surface, onMap, near, far).underside(surface, onMap, near));
}

/** A lattice with four chords between two four-sided ends. */
function addLattice(kit: Kit, steel: Surface, from: readonly Point[], to: readonly Point[], bays: number, chord: number, web = chord * 0.6): void {
  from.forEach((corner, k) => kit.bar(steel, corner, to[k], chord, chord, { isOpen: true }));
  for (let bay = 0; bay <= bays; bay++) {
    const here = from.map((corner, k) => mix(corner, to[k], bay / bays));
    const next = from.map((corner, k) => mix(corner, to[k], (bay + 1) / bays));
    here.forEach((corner, k) => {
      const beside = (k + 1) % here.length;
      kit.bar(steel, corner, here[beside], web, web, { isOpen: true });
      if (bay < bays) kit.bar(steel, bay % 2 ? corner : here[beside], bay % 2 ? next[beside] : next[k], web, web, { isOpen: true });
    });
  }
}

// ─── The deck and what carries it ────────────────────────────

function addDeck(kit: Kit, { deck: { front, back, side }, paint }: SoyuzPadSpec): void {
  const concrete = sheeted('#b5b1a6', { width: 6, height: 6, seam: 0.04, roughness: 0.92, dirt: 0.9 });
  const edge = sheeted(paint === 'green' ? '#8a3f30' : '#a3a29b', { width: 6, height: 1.6, seam: 0.03, roughness: 0.85, dirt: 1 });
  // Two halves, each with half of the opening cut out of it
  const east: Outline = [...flat(arc(OPENING, -Math.PI / 2, Math.PI / 2, 0)), [0, back], [side, back], [side, CORNER_CUT - front], [side - CORNER_CUT, -front], [0, -front]];
  const west: Outline = east.map(([x, z]) => [-x, z] as const).reverse();
  for (const half of [east, west]) kit.plate(concrete, half, 0).underside(concrete, half, -DECK_THICKNESS);
  const around: Outline = [[-side, CORNER_CUT - front], [-side, back], [side, back], [side, CORNER_CUT - front], [side - CORNER_CUT, -front], [CORNER_CUT - side, -front]];
  kit.prism(edge, around, -DECK_THICKNESS, 0, null);
  kit.railing(GALVANISED, ([[-side + 0.3, back - 0.3], [-side + 0.3, CORNER_CUT - front], [CORNER_CUT - side, 0.3 - front], [side - CORNER_CUT, 0.3 - front], [side - 0.3, CORNER_CUT - front], [side - 0.3, back - 0.3]] as const).map(([x, z]) => [x, 0, z] as Point), { spacing: 2 });
  // Steel rim, and the folding floor that surrounds the rocket 0.6 m below the deck
  kit.shell(DARK_GREY, [[OPENING + 0.45, 0], [OPENING + 0.45, 0.14], [OPENING, 0.14]], { sides: ARC * 2 });
  kit.shell(DARK_GREY, [[OPENING, -DECK_THICKNESS], [OPENING, 0.14]], { sides: ARC * 2, isInside: true });
  kit.shell(sheeted('#6b6f6c', { width: 1.2, height: 1.2, seam: 0.05, roughness: 0.6, dirt: 1 }), [[OPENING, -0.6], [4.9, -0.6], [4.9, -0.75]], { sides: ARC * 2 });
  for (const turn of [0, 1, 2, 3].map(k => (k * Math.PI) / 2)) {
    kit.railing(YELLOW, arc(5, turn + 0.1, turn + Math.PI / 2 - 0.1, -0.6, 5), { spacing: 1.4 });
  }
  // Rails from the assembly hall, laid flush
  for (const x of [-0.76, 0.76]) kit.bar(RAIL_STEEL, [x, 0.02, OPENING + 0.5], [x, 0.02, back], 0.12, 0.1);
}

/** What one sees from the pit: the block under the deck, its two legs, and the slope that turns the flame outwards. */
function addFoundation(kit: Kit, { deck: { front, back, side } }: SoyuzPadSpec): void {
  const wall = sheeted('#9c988d', { width: 5, height: 3, seam: 0.05, roughness: 0.95, dirt: 1 });
  const [block, low] = [side - 3, -8];
  const face = 3 - front;
  kit.prism(wall, [[-block, face], [-block, back], [block, back], [block, face]], low, -DECK_THICKNESS, null);
  kit.shell(wall, [[OPENING, low], [OPENING, -DECK_THICKNESS]], { sides: ARC * 2, isInside: true });
  for (const sign of [-1, 1]) {
    kit.prism(wall, rectangle(4.5, 5, [sign * (block - 2.3), face + 2.5]), PIT_FLOOR, low, null);
    kit.quad(wall, ...(sign < 0
      ? [[-block + 4.6, PIT_FLOOR, back], [-block + 4.6, PIT_FLOOR, face + 5], [-block + 4.6, low, face + 5], [-block + 4.6, low, back]]
      : [[block - 4.6, PIT_FLOOR, face + 5], [block - 4.6, PIT_FLOOR, back], [block - 4.6, low, back], [block - 4.6, low, face + 5]]) as [Point, Point, Point, Point]);
  }
  const half = block - 4.6;
  // A curve that meets the flame almost upright and lets it leave almost level
  kit.sheet(wall, (u, v) => {
    const angle = (v * Math.PI) / 2;
    return [(1 - 2 * u) * half, PIT_FLOOR + (low - PIT_FLOOR) * (1 - Math.cos(angle)), -front + (front + OPENING + 1) * Math.sin(angle)];
  }, 1, 12, (_, v, p) => [p[0], v * 34]);
}

// ─── The arms that carry the rocket ──────────────────────────

/** One of four, in its own frame: x points away from the rocket. */
function addSupportArm(kit: Kit, { steel, machine, strut, accent }: Paints): void {
  // A quarter of the square platform around the rocket's waist
  const [corner, tips, inside] = [3.75, 1.82, 1.6];
  const halfFace = 1.32; // from the middle of a face to the arm's own axis, along the face
  const beam = 0.55;
  for (const side of [-1, 1]) {
    const [from, to]: Point[] = [[corner, WAIST - beam / 2, 0], [tips + 0.05, WAIST - beam / 2, side * (corner - tips - 0.05)]];
    kit.bar(accent, from, to, 0.16, beam);
    for (let k = 1; k <= 7; k++) {
      const hole = mix(from, to, k / 8);
      kit.disc(DARK_GREY, [hole[0] + 0.07, hole[1], hole[2] + side * 0.07], [Math.SQRT1_2, 0, side * Math.SQRT1_2], 0.13, 8);
    }
    kit.railing(steel, [[corner, WAIST, 0], [tips + 0.05, WAIST, side * (corner - tips - 0.05)]], { spacing: 0.85 });
    kit.bar(steel, [corner - 0.2, WAIST - 0.4, side * 0.5], [inside, WAIST - 0.4, side * halfFace], 0.18);
  }
  const floor: Outline = [...flat(arc(inside, -0.72, 0.72, 0, 6)), [tips, corner - tips], [corner, 0], [tips, tips - corner]];
  kit.plate(steel, floor, WAIST).underside(steel, floor, WAIST - 0.06);

  // The lattice between the platform, the hinge and the counterweights
  const top: Point[] = [[2, 11.5, -0.7], [2, 11.5, 0.7], [3.5, WAIST - beam, 1], [3.5, WAIST - beam, -1]];
  const foot: Point[] = [[7.8, 4.2, -2], [7.8, 4.2, 2], [11.3, 5.3, 1.5], [11.3, 5.3, -1.5]];
  addLattice(kit, steel, top, foot, 6, 0.17, 0.1);
  for (const side of [-1, 1]) {
    kit.bar(steel, [7.8, 4.2, side * 2], [11.7, 4.5, side * 1.4], 0.24);
    kit.bar(steel, [8.6, 3.4, side * 1.6], [11.3, 5.3, side * 1.5], 0.18);
    kit.pipe(accent, [11.6, 4.5, side * 0.2], [11.6, 4.5, side * 1.6], 0.53, { sides: 22, isCapped: true });
    // Ribs of the stacked weights
    for (const share of [0.35, 0.65, 0.95, 1.25]) kit.pipe(accent, [11.6, 4.5, side * (0.2 + share)], [11.6, 4.5, side * (0.24 + share)], 0.56, { sides: 22, isCapped: true });
  }
  kit.pipe(DARK_GREY, [11.6, 4.5, -1.7], [11.6, 4.5, 1.7], 0.12, { sides: 10, isCapped: true });
  // The strut that takes the rocket's weight down to the hinge
  kit.truss(strut, [1.95, 11.3, 0], [7.4, 3.9, 0], { width: 0.7, depth: 0.55, endWidth: 1.8, endDepth: 0.9, bays: 9, chord: 0.13, web: 0.08 });

  // The machine at its foot
  for (const side of [-1, 1]) {
    const [near, far] = side < 0 ? [-1.75, -1.35] : [1.35, 1.75];
    addSidePlate(kit, machine, [[7.75, 0], [10.5, 0], [10.3, 1.9], [9.4, 4.1], [8.3, 4.5], [7.75, 3.4]], near, far);
    kit.pipe(machine, [10.7, 0.1, side * 0.85], [11, 3.9, side * 0.75], 0.2, { sides: 14 }).pipe(LIGHT_GREY, [10.67, 0.1, side * 0.85], [10.74, 1.1, side * 0.83], 0.27, { sides: 14 });
    kit.box(machine, [9.1, 0.8, side * 2.2], [2, 1.6, 0.7]);
  }
  kit.box(machine, [9.1, 1.4, 0], [2.3, 2.8, 2.7]).box(DARK_GREY, [8.6, 3.5, 0], [0.9, 0.9, 2.7]);
  kit.pipe(DARK_GREY, [8.4, 4.1, -2.1], [8.4, 4.1, 2.1], 0.24, { sides: 16, isCapped: true });
  kit.ladder(accent, [10.55, 0, -1.55], [10.3, 3.4, -1.55], [1, 0, 0]);
}

// ─── The service gantry ──────────────────────────────────────

/** Floors around the rocket when the gantry is closed, measured in the photo. */
const GANTRY_FLOORS = [18.3, 20.6, 22.8, 25.1, 27.5, 30, 32, 34.8, 37];
const GANTRY = { hinge: [7.3, 0.8], top: 38.2, inner: 2.95, outer: 4.35, half: 1.8, lowered: THREE.MathUtils.degToRad(85) } as const;

/** The half on the +x side, drawn as it stands beside the rocket and then lowered about its hinge. */
function addGantryHalf(kit: Kit, { steel, machine, accent }: Paints): void {
  const { hinge: [hingeX, hingeY], top, inner, outer, half, lowered } = GANTRY;
  const swing = new THREE.Matrix4().makeTranslation(hingeX, hingeY, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(-lowered)).multiply(new THREE.Matrix4().makeTranslation(-hingeX, -hingeY, 0));
  kit.within(swing, () => {
    const ring = (y: number): Point[] => [[inner, y, half], [outer, y, half], [outer, y, -half], [inner, y, -half]];
    addLattice(kit, steel, ring(4.2), ring(top), 15, 0.26, 0.13);
    for (const y of GANTRY_FLOORS) addGantryFloor(kit, steel, accent, y);
    for (const side of [-1, 1]) {
      // Air ducts along the back, and the girder with round holes that swings the half
      kit.bar(LIGHT_GREY, [outer + 0.4, 6, side * 1.1], [outer + 0.4, top - 1, side * 1.1], 0.55, 0.5);
      const [foot, head]: Point[] = [[hingeX, hingeY, side * 2.25], [outer - 0.1, 15.8, side * 2.05]];
      kit.bar(steel, foot, head, 0.4, 0.95, { up: [1, 0, 0] });
      for (let k = 2; k <= 6; k++) {
        const [x, y, z] = mix(foot, head, k / 8);
        kit.disc(DARK_GREY, [x, y, z + side * 0.21], [0, 0, side], 0.25, 12);
      }
      kit.bar(steel, [inner, 4.2, side * half], [hingeX - 0.4, 1.6, side * 2.1], 0.3);
    }
    kit.ladder(accent, [outer + 0.1, 5, 0], [outer + 0.1, top, 0], [1, 0, 0]);
    // The small crane on top
    kit.bar(steel, [outer, top, 1.2], [outer, top + 2.2, 1.2], 0.2).bar(steel, [outer, top + 2.1, 1.2], [1.6, top + 3.6, 0.4], 0.16);
  });
  for (const side of [-1, 1]) kit.box(machine, [hingeX, 0.6, side * 2.7], [2.2, 1.2, 0.6]);
  kit.pipe(DARK_GREY, [hingeX, hingeY, -2.9], [hingeX, hingeY, 2.9], 0.22, { sides: 14, isCapped: true });
}

function addGantryFloor(kit: Kit, steel: Surface, accent: Surface, y: number): void {
  const [wide, deep, chamfer] = [3.4, 5.3, 1.6];
  const hollow = y > 30 ? 2.2 : 1.75;
  const edge: Point[] = [[0.05, y, wide], [deep - chamfer - 0.6, y, wide], [deep, y, wide - chamfer], [deep, y, chamfer - wide], [deep - chamfer - 0.6, y, -wide], [0.05, y, -wide]];
  const floor: Outline = [...flat(edge), ...flat(arc(hollow, -Math.PI / 2 + 0.03, Math.PI / 2 - 0.03, y, 8))];
  kit.prism(steel, floor, y - 0.22, y).underside(steel, floor, y - 0.22);
  kit.railing(steel, edge, { spacing: 1.3 });
  for (const side of [-1, 1]) kit.bar(accent, [0.1, y - 0.1, side * hollow], [0.1, y - 0.1, side * wide], 0.14, 0.34);
}

// ─── The masts that bring cables and propellants ─────────────

interface Mast { x: number; length: number; width: number; hasDuct: boolean }
const MASTS: Mast[] = [{ x: 1.7, length: 33, width: 1.7, hasDuct: true }, { x: -2, length: 23.5, width: 1.4, hasDuct: false }];
const MAST = { hinge: 9.2, up: 1.6, lean: THREE.MathUtils.degToRad(23.5) };

/** Swung back from the third stage, over the edge of the pit. */
function addMast(kit: Kit, { steel, machine, accent }: Paints, { x, length, width, hasDuct }: Mast): void {
  const tipped = new THREE.Matrix4().makeRotationX(-MAST.lean).setPosition(x, MAST.up, -MAST.hinge);
  kit.within(tipped, () => {
    const ring = (y: number, w: number): Point[] => [[-w / 2, y, w / 2], [w / 2, y, w / 2], [w / 2, y, -w / 2], [-w / 2, y, -w / 2]];
    addLattice(kit, steel, ring(0, width), ring(length, width * 0.55), Math.round(length / 1.7), 0.18, 0.1);
    if (hasDuct) kit.bar(LIGHT_GREY, [0, 1, width / 2 + 0.25], [0, length - 1.5, width * 0.28 + 0.25], 0.8, 0.3, { up: [0, 0, 1] });
    for (const shift of [-0.35, 0, 0.35]) kit.pipe(DARK_GREY, [shift, 0, -width / 2 - 0.1], [shift * 0.6, length - 0.8, -width * 0.3 - 0.1], 0.07, { sides: 6 });
    // The head that reaches the rocket
    kit.box(steel, [0, length - 0.4, width * 0.3], [width, 1.1, width * 0.9]).bar(steel, [0, length, 0.3], [0, length + 0.5, 2.2], 0.3);
    kit.railing(steel, ring(length + 0.15, width * 1.1), { isClosed: true, spacing: 1 });
    // Weights that pull it back
    for (const side of [-1, 1]) kit.pipe(accent, [side * 0.2, -1.1, -1.5], [side * 1.05, -1.1, -1.5], 0.5, { sides: 20, isCapped: true });
    kit.bar(steel, [0, 0.5, 0], [0, -1.1, -1.5], 0.4);
  });
  kit.box(machine, [x, 0.75, -MAST.hinge], [width * 1.6, 1.5, 1.6]);
  for (const side of [-1, 1]) addMastBearing(kit, machine, x + side * width * 0.65);
}

function addMastBearing(kit: Kit, machine: Surface, x: number): void {
  kit.bar(machine, [x, 0, -MAST.hinge + 1], [x, MAST.up + 0.3, -MAST.hinge], 0.25, 0.6).bar(machine, [x, 0, -MAST.hinge - 1], [x, MAST.up + 0.3, -MAST.hinge], 0.25, 0.6);
}

// ─── Everything together ─────────────────────────────────────

export function buildSoyuzPad(spec: SoyuzPadSpec): Kit {
  const kit = new Kit();
  const paints = PAINTS[spec.paint];
  kit.at([0, SOYUZ_DECK, 0], 0, () => {
    addDeck(kit, spec);
    addFoundation(kit, spec);
    kit.around(4, () => addSupportArm(kit, paints), Math.PI / 4);
    if (spec.hasGantry) kit.around(2, () => addGantryHalf(kit, paints));
    MASTS.forEach(mast => addMast(kit, paints, mast));
    for (const [x, z, width, depth, height] of spec.huts ?? []) {
      const wall = sheeted(spec.paint === 'azure' ? '#56b7d6' : spec.paint === 'blue' ? '#3d56a8' : '#8e9a8c', { width: 1, height: 2.4, rib: 0.2, dirt: 0.6 });
      kit.prism(wall, rectangle(width, depth, [x, z]), 0, height).prism(DARK_GREY, rectangle(width + 0.4, depth + 0.4, [x, z]), height, height + 0.18);
    }
  });
  return kit;
}
