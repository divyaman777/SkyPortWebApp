/** The towers beside a rocket: how people, fuel and power reach it. */

import type { Point } from '../assembly';
import { Kit } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, glass, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addFramework, addStairs, addWalkway, rectangle, uprightLegs } from './framework';

const storeysOf = (height: number, storey: number) => {
  const count = Math.max(2, Math.round(height / storey));
  return Array.from({ length: count + 1 }, (_, k) => (height * k) / count);
};

const FOOT = 0.3048;

/** Floors with railings at every level but the lowest; `open` leaves room for the lift. */
function addFloors(kit: Kit, steel: Surface, rail: Surface, levels: readonly number[], width: number, depth: number): void {
  levels.slice(1).forEach(y => kit.deck(steel, rail, rectangle(width + 0.7, depth + 0.7), y, { thickness: 0.22 }));
}

function addLift(kit: Kit, shaft: Surface, [x, z]: readonly [number, number], height: number, size = 2.7): void {
  kit.prism(shaft, rectangle(size, size, [x, z]), 0, height + 3.4);
}

// ─── A tower like many: open steel, a lift, stairs, arms ─────

export interface LaunchTowerSpec {
  kind: 'launch-tower';
  height: number;
  side: number;
  color?: string;
  arms?: boolean;
  isClad?: boolean;
  style?: 'fss-39a';
  /** Enclosed floors at the top that reach out beyond the tower: outline from above, x and z, counter-clockwise on a map. */
  head?: { outline: [number, number][]; from: number };
}

/** Supply lines cross to the rocket on trusses that swing away at launch. */
function addSupplyArm(kit: Kit, steel: Surface, y: number, from: number, to: number, z: number): void {
  kit.truss(steel, [from, y, z], [to, y, z], { width: 1.5, depth: 2.1, endWidth: 1.1, endDepth: 1.4, bays: Math.max(2, Math.round((to - from) / 1.9)), chord: 0.17 });
  for (const [side, radius] of [[-0.35, 0.16], [0.05, 0.11], [0.35, 0.16]]) kit.pipe(GALVANISED, [from, y - 0.55, z + side], [to, y - 0.4, z + side], radius, { sides: 10, isCapped: true });
}

export function buildLaunchTower(spec: LaunchTowerSpec): Kit {
  if (spec.style === 'fss-39a') return fixedServiceStructure(spec.height);
  const { height, side, color = '#83898c', arms = true, isClad, head } = spec;
  const kit = new Kit();
  const steel = painted(color);
  const levels = storeysOf(height, 6.1);
  addFramework(kit, steel, { legsAt: uprightLegs(side, side), levels, leg: Math.max(0.35, side * 0.055), beam: side * 0.04, brace: side * 0.032, bracing: 'peaks' });
  addFloors(kit, steel, GALVANISED, levels, side, side);
  addLift(kit, sheeted('#9ba1a4', { width: 1, height: 3, rib: 0.25 }), [-side * 0.24, -side * 0.2], height);
  addStairs(kit, steel, GALVANISED, levels, { x: -side * 0.36, z: side * 0.22, length: Math.min(4, side * 0.4), width: 0.9 });
  if (isClad) {
    const panel = sheeted(color, { width: 1.2, height: 5.2, rib: 0.3, roughness: 0.4 });
    levels.slice(1, -1).forEach((y, k) => kit.prism(panel, rectangle(side + 0.9, side + 0.9), y + 1.4, levels[k + 2] - 0.4, null));
  }
  if (head) {
    const wall = sheeted('#c4c8c8', { width: 1.2, height: 3.2, rib: 0.3 });
    kit.deck(steel, GALVANISED, head.outline, head.from, { thickness: 0.4 });
    kit.prism(wall, head.outline.map(([x, z]) => [x * 0.94, z * 0.94] as const), head.from + 3.4, height).underside(steel, head.outline, head.from + 3.4);
    kit.deck(steel, GALVANISED, head.outline, height, { thickness: 0.3 });
    for (const [x, z] of head.outline) kit.bar(steel, [x * 0.94, head.from, z * 0.94], [x * 0.94, head.from + 3.4, z * 0.94], 0.3);
  }
  if (arms) [0.36, 0.56, 0.74, 0.9].forEach((share, k) => addSupplyArm(kit, steel, levels[Math.round(share * (levels.length - 1))] + 1.4, side / 2, side / 2 + side * 0.72, (k % 2 ? 1 : -1) * side * 0.2));
  kit.pipe(WHITE, [side * 0.3, height, side * 0.3], [side * 0.3, height * 1.05, side * 0.3], 0.14, { endRadius: 0.05 });
  kit.box(CONCRETE, [0, 0.1, 0], [side * 1.25, 1, side * 1.25]);
  return kit;
}

// ─── Launch Complex 39A ──────────────────────────────────────

/**
 * The Fixed Service Structure of the Space Shuttle, as SpaceX uses it. Plan,
 * floors, crew arm and the platform with the escape baskets: laser scan of 2018.
 * Its roof is 247 ft above the pad and its mast ends at 347 ft (NASA).
 */
function fixedServiceStructure(height: number): Kit {
  const kit = new Kit();
  const [width, depth, roof] = [12.6, 12.5, 247 * FOOT];
  const steel = painted('#6d7376');
  const floors = [0, 8.5, ...Array.from({ length: 11 }, (_, k) => 14.7 + k * 6.09)];
  const levels = [...floors.slice(0, -1), roof];
  addFramework(kit, steel, { legsAt: uprightLegs(width, depth), levels, leg: 0.72, beam: 0.55, brace: 0.42, bracing: 'peaks' });
  addFloors(kit, steel, GALVANISED, levels, width, depth);
  addLift(kit, sheeted('#8d9396', { width: 1, height: 3, rib: 0.25 }), [-1.6, -1.2], roof - 3, 4.6);
  addStairs(kit, steel, GALVANISED, levels.slice(0, -1), { x: -5.1, z: 2, length: 4.2 });
  // Dark glossy panels hang on the upper storeys, a gap between each row
  const panel = sheeted('#17191b', { width: 1.55, height: 4.2, roughness: 0.16, metalness: 0.15, dirt: 0.2 });
  for (let k = 3; k + 2 < levels.length; k++) {
    const [low, high] = [levels[k] + 1.25, levels[k + 1] - 0.45];
    kit.prism(panel, rectangle(width + 1.1, depth + 1.1), low, high, null);
  }
  // The platform where slide wires to the ground begin, on the side away from the rocket
  const [west, baskets] = [-width / 2, levels[levels.length - 3]];
  kit.deck(steel, GALVANISED, rectangle(5, 17.6, [west - 2.5, 1.1]), baskets);
  for (const z of [-6.5, -1, 4.5, 9]) kit.girder(steel, [west - 4.8, baskets - 0.3, z], [west, baskets - 5.2, Math.max(-6, Math.min(6, z))], 0.3, 0.4);
  kit.deck(steel, GALVANISED, rectangle(5, 17.6, [west - 2.5, 1.1]), baskets + 3.4, { rails: [] });
  for (const z of [-7.4, -3.2, 1.1, 5.4, 9.6]) kit.bar(steel, [west - 4.8, baskets, z], [west - 4.8, baskets + 3.4, z], 0.18);
  // Crew arm, rising a little towards the cabin where the crew boards
  const shell = sheeted('#eef0ef', { width: 1.5, height: 3, roughness: 0.3, dirt: 0.2 });
  const [from, to]: Point[] = [[6.3, 66.6, 5.6], [27.9, 68.4, 3.4]];
  addWalkway(kit, { frame: DARK_GREY, wall: shell, pane: glass('#0c1013') }, from, to, { width: 2.7, height: 3 });
  kit.at([29.8, 68.4, 3.2], 0.1, cabin => {
    cabin.prism(shell, rectangle(4.2, 4.4), -0.2, 3.5);
    cabin.underside(DARK_GREY, rectangle(4.2, 4.4), -0.2);
    for (const z of [-2.22, 2.22]) cabin.quad(glass('#0c1013'), [-1.4 * Math.sign(z), 1.2, z], [1.4 * Math.sign(z), 1.2, z], [1.4 * Math.sign(z), 2.7, z], [-1.4 * Math.sign(z), 2.7, z]);
  });
  kit.pipe(steel, [6.5, 62.6, 5.6], [6.5, 72.4, 5.6], 0.55, { sides: 18, isCapped: true });
  for (const z of [4.8, 6.4]) kit.girder(steel, [6.5, 72, 5.6], [20, 71.3, z - 1.2], 0.2, 0.26);
  // Mast
  kit.truss(steel, [0, roof, 0], [0, roof + 4.4, 0], { width: 3, endWidth: 2.6, bays: 2, chord: 0.22, isCrossed: true });
  kit.shell(WHITE, [[0.82, roof + 4.4], [0.78, height - 0.6], [0, height]], { sides: 24 });
  kit.box(CONCRETE, [0, -0.1, 0], [width + 3, 0.6, depth + 3]);
  return kit;
}

// ─── SpaceX's Starship towers ────────────────────────────────

export interface CatchTowerSpec { kind: 'catch-tower'; height: number; side: number }

/**
 * Seen from above it stands with one corner towards the rocket, which here is +x.
 * Storeys, arms and the arm that fuels the ship: laser scan of Starbase, 2022.
 */
export function buildCatchTower({ height }: CatchTowerSpec): Kit {
  const kit = new Kit();
  const steel = painted('#565d62');
  const reach = 9; // from the middle to each corner
  const [base, roof] = [11.3, height - 3.1];
  const levels = [base, ...Array.from({ length: 23 }, (_, k) => 17 + k * 5.47)].filter(y => y < roof - 3).concat(roof);
  const legsAt = (y: number): Point[] => [[reach, y, 0], [0, y, -reach], [-reach, y, 0], [0, y, reach]];
  addFramework(kit, steel, { legsAt, levels: [0, ...levels], leg: 1.5, beam: 0.62, brace: 0.55, bracing: 'dips' });
  const outline = legsAt(0).map(([x, , z]) => [x, z] as const).reverse();
  kit.prism(sheeted('#777b7a', { width: 3, height: 3.7, seam: 0.05, roughness: 0.8 }), outline.map(([x, z]) => [x * 0.97, z * 0.97] as const), -1, base);
  // Lift, stairs and cable trays run up inside
  kit.at([0, 0, 0], Math.PI / 4, inner => {
    addLift(inner, sheeted('#595f62', { width: 1.2, height: 5.4, rib: 0.3 }), [-1.5, -1.5], roof - 4, 3);
    addStairs(inner, steel, GALVANISED, levels, { x: 1.6, z: 0.4, length: 4, width: 1 });
    levels.forEach(y => inner.deck(steel, GALVANISED, rectangle(12.4, 12.4), y, { thickness: 0.18 }));
    inner.deck(steel, GALVANISED, rectangle(17, 18.2, [1.4, 0]), roof, { thickness: 0.7 });
  });
  for (const z of [-0.7, 0.7]) kit.pipe(GALVANISED, [-reach + 1.4, base, z], [-reach + 1.4, roof, z], 0.22, { sides: 10 });
  kit.truss(steel, [0, roof, 0], [0, height - 3, 0], { width: 3, bays: 1, chord: 0.2 });
  kit.pipe(steel, [0, height - 3, 0], [0, height, 0], 0.12, { endRadius: 0.04 });
  addCatchArms(kit, steel, roof - 19.6);
  // The arm that fuels the ship
  const fuel = roof - 55;
  kit.truss(steel, [reach - 1, fuel, 0], [24, fuel, 0], { width: 4, depth: 6, endWidth: 3, endDepth: 3.6, bays: 5, chord: 0.45 });
  kit.box(DARK_GREY, [25, fuel, 0], [2.4, 3.4, 3.6]);
  for (const z of [-1.1, 0, 1.1]) kit.pipe(GALVANISED, [reach - 1, fuel - 2.2, z], [25, fuel - 1, z], 0.3, { sides: 12 });
  return kit;
}

const ARMS = { gap: 9.4, width: 4.2, near: 22, far: 41, height: 5.4 };

/** Two arms on a carriage that climbs the tower. They stack the ship and close around the falling booster. */
function addCatchArms(kit: Kit, steel: Surface, y: number): void {
  const reach = 9;
  for (const side of [-1, 1]) {
    const z = side * (ARMS.gap + ARMS.width) / 2;
    // Carriage on the two faces towards the rocket
    kit.truss(steel, [reach + 1.4, y, 0], [1.2, y, side * (reach + 0.9)], { width: 1.8, depth: 8.5, bays: 4, chord: 0.5, isCrossed: true });
    kit.truss(steel, [reach + 1.2, y, side * 0.9], [ARMS.near + 1, y, z], { width: 2.4, depth: 4.6, endWidth: 3.4, bays: 4, chord: 0.5 });
    kit.truss(steel, [ARMS.near, y, z], [ARMS.far, y, z], { width: ARMS.width, depth: ARMS.height, endDepth: ARMS.height * 0.62, bays: 7, chord: 0.5 });
    // The rail that the booster's pins land on
    const inside = side * (ARMS.gap / 2 + 0.3);
    kit.bar(DARK_GREY, [ARMS.near + 0.5, y + ARMS.height / 2 + 0.3, inside], [ARMS.far, y + ARMS.height * 0.31 + 0.6, inside], 0.9, 0.55);
    kit.bar(BLACK, [ARMS.near + 1, y, inside - side * 0.45], [ARMS.far, y, inside - side * 0.45], 0.35, 1.4);
    kit.pipe(GALVANISED, [reach + 2, y + 3.2, side * 1.6], [ARMS.near + 2, y + 2, z - side * 0.6], 0.34, { sides: 14, isCapped: true });
    for (const x of [-0.35, 0.35]) kit.bar(BLACK, [reach + 0.8 + x, y + 4, side * 0.5], [reach + 0.4 + x, y + 19, side * 0.4], 0.06, 0.06, { isOpen: true });
  }
}
