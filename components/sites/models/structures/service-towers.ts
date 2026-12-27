/**
 * service-towers.ts
 *
 * Towers that surround a rocket until shortly before it leaves. Some are halls on
 * rails that roll away; others stay, and fold their floors back like shutters.
 * All of them face the rocket with their +x side.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit, type Outline } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, painted, RAIL_STEEL, sheeted, WHITE, type Surface } from '../surfaces';
import { addFramework, addStairs, rectangle, uprightLegs } from './framework';

const YELLOW = painted('#d3ab3a');

const evenly = (from: number, to: number, step: number): number[] => {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, k) => from + ((to - from) * k) / count);
};

// ─── Halls on rails ──────────────────────────────────────────

export interface RollingTowerSpec {
  kind: 'rolling-tower';
  height: number;
  /** Across the side that faces the rocket. */
  width: number;
  /** Along the rails. */
  depth: number;
  color: string;
  /** Colour of the foot of its walls, its corners and its doors. */
  accent: string;
  /** The bay that closes around the rocket. */
  bay: { width: number; height: number; depth: number };
  hasArchedRoof?: boolean;
  /** Floors at the top that reach out over the rocket. */
  overhang?: number;
  /** Coloured panels that thin out upwards, as on the tower at Vostochny. */
  hasMosaic?: boolean;
  /** The stretch it is parked on, counted from its back, and the distance between the two rails. The rest lies in the photo of the ground, which is not level. */
  rails?: { length: number; gauge: number };
}

const WHEELS = 1.6; // the hall hangs this high above its rails

function addBay(kit: Kit, { width, depth, bay }: RollingTowerSpec, wall: Surface, top: number): void {
  const [front, half, open, inside] = [depth / 2, width / 2, bay.width / 2, depth / 2 - bay.depth];
  const plan: Outline = [[-front, half], [front, half], [front, open], [inside, open], [inside, -open], [front, -open], [front, -half], [-front, -half]];
  kit.prism(wall, plan, WHEELS, bay.height, null).underside(DARK_GREY, plan, WHEELS);
  kit.prism(wall, rectangle(depth, width), bay.height, top, null).underside(DARK_GREY, rectangle(depth, width), bay.height);
  // Working floors along the walls of the bay
  const ledge = Math.min(1.7, open * 0.3);
  for (const y of evenly(7, bay.height - 5, 5)) {
    const floor: Outline = [[inside, open], [front - 1, open], [front - 1, open - ledge], [inside + ledge, open - ledge], [inside + ledge, ledge - open], [front - 1, ledge - open], [front - 1, -open], [inside, -open]];
    kit.prism(YELLOW, floor, y - 0.25, y).underside(DARK_GREY, floor, y - 0.25);
    kit.railing(GALVANISED, [[front - 1, y, open - ledge], [inside + ledge, y, open - ledge], [inside + ledge, y, ledge - open], [front - 1, y, ledge - open]], { spacing: 2.4 });
  }
}

/** A barrel roof over the whole hall, its ends closed with flat gables. */
function addArchedRoof(kit: Kit, { width, depth, height }: RollingTowerSpec, eaves: number): void {
  const [half, front, rise, steps] = [width / 2 + 0.3, depth / 2 + 0.4, height - eaves, 18];
  const sheet = sheeted('#c9cdce', { width: 1, height: 6, rib: 0.3, roughness: 0.4 });
  const gable = sheeted('#d9dcdd', { width: 1.2, height: 4, rib: 0.3 });
  const at = (k: number, x: number): Point => {
    const angle = (k / steps) * Math.PI;
    return [x, eaves + Math.sin(angle) * rise, Math.cos(angle) * half];
  };
  for (let k = 0; k < steps; k++) {
    kit.quad(sheet, at(k, -front), at(k, front), at(k + 1, front), at(k + 1, -front));
    kit.facet(gable, [front, eaves, 0], at(k + 1, front), at(k, front)).facet(gable, [-front, eaves, 0], at(k, -front), at(k + 1, -front));
  }
}

/** Panels in three blues: solid at the foot, fewer and fewer above. */
function addMosaic(kit: Kit, { width, depth }: RollingTowerSpec, top: number): void {
  const blues = ['#123f7c', '#1f6fb4', '#4bb3da'].map(color => sheeted(color, { width: 1.2, height: 2.4, roughness: 0.4, dirt: 0.2 }));
  const panel = 1.2;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [length, reach, turn] of [[depth, width / 2, 0], [depth, width / 2, Math.PI], [width, depth / 2, Math.PI / 2], [width, depth / 2, -Math.PI / 2]] as const) {
    if (turn === Math.PI / 2) continue; // the front is the open bay
    kit.at([0, 0, 0], turn, side => {
      for (let x = -length / 2 + panel * 1.5; x < length / 2 - panel; x += panel) {
        for (let y = WHEELS + 1; y < top * 0.62; y += panel * 2) {
          if (random() < Math.pow(y / (top * 0.62), 0.7)) continue;
          side.quad(blues[Math.floor(random() * 3)], [x, y, reach + 0.05], [x + panel, y, reach + 0.05], [x + panel, y + panel * 2, reach + 0.05], [x, y + panel * 2, reach + 0.05]);
        }
      }
    });
  }
}

export function buildRollingTower(spec: RollingTowerSpec): Kit {
  const { height, width, depth, color, accent, bay, hasArchedRoof, overhang = 0, hasMosaic, rails } = spec;
  const kit = new Kit();
  const wall = sheeted(color, { width: 1.1, height: 5, rib: 0.28, roughness: 0.5, dirt: 0.5 });
  const trim = painted(accent);
  const [front, half, open] = [depth / 2, width / 2, bay.width / 2];
  const eaves = hasArchedRoof ? height - width * 0.17 : height;
  addBay(kit, spec, wall, eaves);
  if (hasArchedRoof) addArchedRoof(kit, spec, eaves);
  else {
    kit.plate(sheeted('#aeb2b1', { width: 2, height: 6, dirt: 1 }), rectangle(depth, width), eaves);
    kit.railing(GALVANISED, uprightLegs(depth - 0.6, width - 0.6)(eaves), { isClosed: true, spacing: 2.4 });
    kit.box(trim, [-front * 0.4, eaves + 1.3, half * 0.3], [depth * 0.3, 2.6, width * 0.25]);
  }
  if (hasMosaic) addMosaic(kit, spec, eaves);
  else kit.prism(sheeted(accent, { width: 1.1, height: 5, rib: 0.28, dirt: 0.8 }), rectangle(depth + 0.16, half - open, [0, (half + open) / 2]), WHEELS, 6, null)
    .prism(sheeted(accent, { width: 1.1, height: 5, rib: 0.28, dirt: 0.8 }), rectangle(depth + 0.16, half - open, [0, -(half + open) / 2]), WHEELS, 6, null);
  // Corner posts, and door leaves folded back beside the bay
  for (const [x, z] of [[front, half], [front, -half], [-front, half], [-front, -half]]) kit.bar(trim, [x, WHEELS, z], [x, eaves, z], 0.7);
  for (const side of [-1, 1]) {
    const leaf = Math.min(open * 0.95, half - open);
    kit.box(sheeted('#c3c8ca', { width: leaf / 2, height: 5, seam: 0.06 }), [front + 0.4, (WHEELS + bay.height) / 2 + 0.6, side * (open + leaf / 2 + 0.2)], [0.5, bay.height - WHEELS - 1.5, leaf]);
    for (const y of evenly(WHEELS + 1.4, bay.height - 1, 7)) kit.bar(DARK_GREY, [front + 0.75, y, side * (open + 0.3)], [front + 0.75, y, side * (open + leaf)], 0.18);
  }
  kit.bar(DARK_GREY, [front + 0.5, bay.height + 0.4, -half], [front + 0.5, bay.height + 0.4, half], 0.8, 0.9);
  if (overhang) {
    const low = eaves - height * 0.16;
    kit.prism(wall, rectangle(overhang, width * 0.72, [front + overhang / 2, 0]), low, eaves).underside(DARK_GREY, rectangle(overhang, width * 0.72, [front + overhang / 2, 0]), low);
    for (const side of [-1, 1]) kit.girder(trim, [front, low - overhang * 0.8, side * width * 0.3], [front + overhang * 0.9, low, side * width * 0.3], 0.35, 0.5);
  }
  // Stairs climb the outside of one wall
  const steel = painted('#8d9498');
  const stairLevels = evenly(WHEELS, eaves - 3, 4.6);
  kit.at([-front * 0.35, 0, half + 1.4], Math.PI / 2, outside => {
    addStairs(outside, steel, YELLOW, stairLevels, { x: -0.5, z: 0, length: 3.6, width: 0.9 });
    for (const x of [-1.3, 1.6]) for (const z of [-2.6, 2.6]) outside.bar(steel, [x, 0, z], [x, eaves - 3, z], 0.2);
  });
  addBogies(kit, spec, trim);
  if (rails) {
    for (const side of [-1, 1]) {
      const z = (side * rails.gauge) / 2;
      kit.prism(CONCRETE, rectangle(rails.length, 1.8, [rails.length / 2 - front, z]), -2.5, 0.12);
      for (const shift of [-0.4, 0.4]) kit.bar(RAIL_STEEL, [-front, 0.2, z + shift], [rails.length - front, 0.2, z + shift], 0.12, 0.16);
    }
  }
  return kit;
}

/** Four trucks with four wheels each, on both sides. */
function addBogies(kit: Kit, { width, depth, rails }: RollingTowerSpec, trim: Surface): void {
  const z = (rails?.gauge ?? width * 0.9) / 2;
  for (const side of [-1, 1]) for (const share of [-0.38, 0.38]) {
    const x = depth * share;
    kit.box(trim, [x, 1.25, side * z], [5, 0.7, 1.3]);
    for (const step of [-1.8, -0.6, 0.6, 1.8]) kit.pipe(BLACK, [x + step, 0.68, side * z - 0.5], [x + step, 0.68, side * z + 0.5], 0.42, { sides: 18, isCapped: true });
  }
}

// ─── Towers that stay, with floors that fold back ────────────

export interface SwingTowerSpec {
  kind: 'swing-tower';
  height: number;
  /** Across the side that faces the rocket. */
  width: number;
  depth: number;
  color: string;
  /** Colour of the folding floors. */
  platformColor: string;
  /** From the lowest to the highest of the folding floors. */
  platforms?: {
    from: number; to: number; count: number;
    /** From the tower's front to the rocket. */
    reach: number;
    /** How far they are opened, in degrees: 90 stands out to the sides, 180 lies along the tower. */
    opened?: number;
  };
  /** Arms for cables, pipes and people that swing away at launch. */
  arms?: { heights: readonly number[]; reach: number };
  /** Side of the concrete core around its lifts. */
  core?: number;
  /** Concrete or clad walls: behind the tower, and along one side. */
  wall?: { color: string; depth: number };
  crane?: string;
  /** Height of a lattice mast on the roof. */
  mast?: number;
}

type Platforms = NonNullable<SwingTowerSpec['platforms']>;

/** A bridge of trusses on a hinge at the tower's front, with a small floor at its end. */
function addSwingArm(kit: Kit, steel: Surface, [x, y, z]: Point, reach: number): void {
  const end = z * 0.25;
  for (const level of [0, 2.9]) kit.truss(steel, [x, y + level, z], [x + reach, y + level, end], { width: 2.6, depth: 0.9, bays: 8, chord: 0.24 });
  kit.deck(steel, GALVANISED, rectangle(3, 4, [x + reach - 0.5, end]), y + 0.5);
  for (const share of [0, 0.25, 0.5, 0.75, 1]) for (const side of [-1.2, 1.2]) {
    const at = z + (end - z) * share + side;
    kit.bar(steel, [x + reach * share, y, at], [x + reach * share, y + 2.9, at], 0.2);
  }
  kit.pipe(DARK_GREY, [x + 0.2, y - 1.4, z], [x + 0.2, y + 4.4, z], 0.45, { sides: 16, isCapped: true });
  kit.girder(steel, [x, y - reach * 0.35, z], [x + reach * 0.55, y - 0.4, z * 0.6], 0.3, 0.4);
}

/** A pair of half floors, opened towards the sides; when closed they meet around the rocket. */
function addFoldingFloor(kit: Kit, steel: Surface, { width, depth }: SwingTowerSpec, platforms: Platforms, y: number, isLast: boolean): void {
  const half = width / 2;
  const [length, bite] = [platforms.reach * 2, platforms.reach * 0.5];
  for (const side of [-1, 1]) {
    // Each half in its closed place, from the hinge at the tower's corner to the middle
    const curve = Array.from({ length: 7 }, (_, k) => [platforms.reach - Math.cos((k / 6) * Math.PI) * bite, -half + Math.sin((k / 6) * Math.PI) * bite] as const);
    const outline: Outline = [[0, 0], [length, 0], [length, -half], ...[...curve].reverse(), [0, -half]];
    const placed: Outline = side > 0 ? outline : outline.map(([x, z]) => [x, -z] as const).reverse();
    kit.at([depth / 2, y, side * half], -side * THREE.MathUtils.degToRad(platforms.opened ?? 96), floor => {
      floor.prism(steel, placed, -0.3, 0).underside(DARK_GREY, placed, -0.3);
      floor.railing(steel, placed.map(([x, z]) => [x, 0, z] as Point), { isClosed: true, spacing: 1.8 });
      if (!isLast) floor.bar(steel, [length * 0.75, 0, side * -0.3], [0.2, (platforms.to - platforms.from) / platforms.count - 0.4, side * -0.3], 0.18);
    });
    kit.pipe(DARK_GREY, [depth / 2 + 0.1, y - 0.8, side * half], [depth / 2 + 0.1, y + 0.8, side * half], 0.3, { sides: 12 });
  }
}

/** A slewing crane on the roof, its jib over the rocket. */
function addRoofCrane(kit: Kit, steel: Surface, roof: number, reach: number): void {
  const [foot, jib] = [roof + 1, roof + 6.5];
  kit.truss(steel, [0, foot, 0], [0, jib, 0], { width: 2.4, bays: 3, chord: 0.26 });
  kit.truss(steel, [-reach * 0.62, jib, 0], [reach, jib, 0], { width: 1.5, depth: 1.5, bays: 12, chord: 0.22 });
  kit.truss(steel, [0, jib, 0], [0, jib + 6, 0], { width: 1.6, endWidth: 0.4, bays: 3, chord: 0.22 });
  for (const end of [-reach * 0.55, reach * 0.8]) kit.bar(steel, [0, jib + 5.8, 0], [end, jib + 0.8, 0], 0.16);
  kit.box(steel, [-reach * 0.56, jib - 1.2, 0], [reach * 0.18, 2.2, 2.2]).box(steel, [1.7, jib - 1.4, 0], [1.6, 2, 1.8]);
  kit.bar(BLACK, [reach * 0.86, jib - 0.6, 0], [reach * 0.86, jib - 4.5, 0], 0.07).box(DARK_GREY, [reach * 0.86, jib - 4.9, 0], [0.5, 0.8, 0.5]);
}

export function buildSwingTower(spec: SwingTowerSpec): Kit {
  const { height, width, depth, color, platformColor, platforms, arms, core, wall, crane, mast = 0 } = spec;
  const kit = new Kit();
  const steel = painted(color);
  const roof = height - mast - (crane ? 12.5 : 0);
  const levels = evenly(0, roof, 5.6);
  addFramework(kit, steel, { legsAt: uprightLegs(depth, width), levels, leg: 0.75, beam: 0.5, brace: 0.34, bracing: 'peaks' });
  levels.slice(1).forEach(y => kit.deck(steel, GALVANISED, rectangle(depth + 0.6, width + 0.6), y, { thickness: 0.26 }));
  if (core) kit.prism(sheeted('#cfcfc9', { width: 3, height: 5.6, seam: 0.03, roughness: 0.8 }), rectangle(core, core, [-depth * 0.18, -width * 0.12]), 0, roof + 1.5);
  else kit.prism(sheeted('#aab0b2', { width: 1, height: 3, rib: 0.25 }), rectangle(3.2, 3.2, [-depth * 0.2, -width * 0.26]), 0, roof + 3.2);
  addStairs(kit, steel, GALVANISED, levels, { x: -depth * 0.3, z: width * 0.16, length: Math.min(4.2, width * 0.3) });
  // Pipes for propellants and air along the front
  for (const z of [-0.18, -0.06, 0.06, 0.18]) kit.pipe(z > 0.1 ? WHITE : GALVANISED, [depth / 2 + 0.45, 1, z * width], [depth / 2 + 0.45, roof - 4, z * width], 0.2, { sides: 10 });
  const swinging = painted(platformColor);
  if (platforms) {
    evenly(platforms.from, platforms.to, (platforms.to - platforms.from) / (platforms.count - 1))
      .forEach((y, k, all) => addFoldingFloor(kit, swinging, spec, platforms, y, k === all.length - 1));
  }
  arms?.heights.forEach((y, k) => addSwingArm(kit, swinging, [depth / 2, y, (k % 2 ? 1 : -1) * width * 0.22], arms.reach));
  if (wall) {
    const concrete = sheeted(wall.color, { width: 3, height: 5.6, seam: 0.04, roughness: 0.8, dirt: 0.8 });
    kit.prism(concrete, rectangle(wall.depth, width + 1.6, [-depth / 2 - wall.depth / 2 - 0.4, 0]), 0, roof + 3.6);
    for (const y of levels.slice(1, -1)) for (const z of [-0.3, 0, 0.3]) kit.window(DARK_GREY, [-depth / 2 - wall.depth - 0.4, y + 1.6, z * width], [-1, 0, 0], 1.6, 1.4);
  }
  kit.prism(CONCRETE, rectangle(depth + 3, width + 3), -0.8, 0.4);
  if (crane) addRoofCrane(kit, painted(crane), roof, Math.max(17, depth * 1.35));
  if (mast) {
    kit.truss(steel, [0, roof, 0], [0, roof + mast * 0.8, 0], { width: 4, endWidth: 1, bays: 5, chord: 0.26, isCrossed: true });
    kit.pipe(WHITE, [0, roof + mast * 0.8, 0], [0, height, 0], 0.14, { endRadius: 0.04 });
  }
  return kit;
}
