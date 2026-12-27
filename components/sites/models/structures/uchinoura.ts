/**
 * uchinoura.ts
 *
 * The launcher of the Mu rockets above the sea at Uchinoura, which Epsilon took
 * over: a closed tower in which rockets are stacked, and a red arm that swings them
 * out and holds them until they leave. Scaled from photos of Epsilon 2 and 4
 * (the rocket is 26 m tall); ground plan of the tower from OpenStreetMap.
 */

import type { Point } from '../assembly';
import { Kit } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addFramework, addStairs, rectangle, uprightLegs } from './framework';

const RED = painted('#b23a35');
const ARM_RED = painted('#d2482f');
const PANEL = sheeted('#d9d6cb', { width: 1.3, height: 3.6, rib: 0.2, roughness: 0.55, dirt: 0.6 });
const BLUE_DOOR = sheeted('#2f536b', { width: 1.6, height: 4, rib: 0.25, roughness: 0.5 });

// ─── The assembly tower; the launcher is on its +x side ──────

export interface MuTowerSpec { kind: 'mu-tower'; height: number; width: number; depth: number }

/** Heights of its floors as shares of the roof's height; the lowest is a tall hall. */
const FLOORS = [0, 0.215, 0.28, 0.346, 0.42, 0.515, 0.62, 0.674, 0.74, 0.817, 0.9, 1];

/** Doors in two leaves, a deeper bay below them, and a head that reaches out above. */
function addLauncherSide(kit: Kit, levels: readonly number[], front: number, depth: number): void {
  const door = depth * 0.62;
  const [bayTop, doorTop, roof] = [levels[5], levels[9], levels[11]];
  const bay = rectangle(1.5, door + 1, [front + 0.75, 0]);
  kit.prism(PANEL, bay, 0.2, bayTop, null).plate(PANEL, bay, bayTop).underside(DARK_GREY, bay, 0.2);
  const leaves = (surface: Surface, x: number, low: number, high: number) => {
    for (const side of [-1, 1]) kit.box(surface, [x, (low + high) / 2, (side * door) / 4], [0.24, high - low - 0.2, door / 2 - 0.12]);
  };
  leaves(PANEL, front + 1.6, 0.4, levels[3]);
  leaves(BLUE_DOOR, front + 1.6, levels[3], bayTop);
  leaves(PANEL, front + 0.18, bayTop, levels[7]);
  leaves(BLUE_DOOR, front + 0.18, levels[7], doorTop);
  const head = rectangle(2.2, depth * 0.86, [front + 1.1, 0]);
  kit.prism(PANEL, head, doorTop, roof, null).underside(RED, head, doorTop);
  for (const z of [-0.4, 0.4]) kit.girder(RED, [front, doorTop - 2.6, z * depth], [front + 2.1, doorTop, z * depth], 0.22, 0.3);
}

function addRoof(kit: Kit, height: number, width: number, depth: number): void {
  const [front, half] = [width / 2, depth / 2];
  kit.deck(RED, GALVANISED, rectangle(width + 3.6, depth + 2, [0.9, 0]), height + 0.35, { thickness: 0.35 });
  kit.box(PANEL, [-1, height + 1.4, 1.5], [2.6, 2, 2.6]);
  for (const [x, z, tall] of [[front - 1, 1.5 - half, 11], [3 - front, half - 2, 8.5], [5.5 - front, half - 1.5, 10]] as const) {
    kit.pipe(GALVANISED, [x, height, z], [x, height + tall, z], 0.1, { endRadius: 0.05 });
    kit.box(GALVANISED, [x, height + tall * 0.42, z], [0.7, 1.1, 0.7]);
    for (const [dx, dz] of [[1.5, 0], [-0.8, 1.3], [-0.8, -1.3]]) kit.bar(GALVANISED, [x + dx, height + 0.3, z + dz], [x, height + 3.6, z], 0.08);
  }
}

export function buildMuTower({ height, width, depth }: MuTowerSpec): Kit {
  const kit = new Kit();
  const [front, half] = [width / 2, depth / 2];
  const levels = FLOORS.map(share => share * height);
  const staircase = 3; // the open strip on the far side
  const back = staircase - front;
  const body = rectangle(front - back, depth, [(front + back) / 2, 0]);
  kit.prism(PANEL, body, 0, height, null).underside(DARK_GREY, body, 0.05);

  // Red beams show at every floor and at the corners
  for (const y of levels.slice(1)) {
    for (const z of [-half - 0.05, half + 0.05]) kit.bar(RED, [back, y, z], [front, y, z], 0.28);
    kit.bar(RED, [front + 0.05, y, -half], [front + 0.05, y, half], 0.28);
  }
  for (const [x, z] of [[front, half], [front, -half], [back, half], [back, -half]]) kit.bar(RED, [x, 0, z], [x, height, z], 0.42);

  kit.at([(back - front) / 2, 0, 0], 0, outside => {
    addFramework(outside, RED, { legsAt: uprightLegs(staircase, depth), levels, leg: 0.36, beam: 0.24, brace: 0.18, bracing: 'zigzag' });
    levels.slice(1, -1).forEach(y => outside.deck(RED, RED, rectangle(staircase, depth), y, { thickness: 0.14 }));
    addStairs(outside, RED, GALVANISED, levels, { x: -0.6, z: -half * 0.4, length: 3.6, width: 0.9 });
  });
  // The lift runs behind a lattice on one side
  const lift = width * 0.38;
  kit.at([front - lift / 2, 0, half + 0.7], 0, outside => {
    addFramework(outside, RED, { legsAt: uprightLegs(lift, 1.4), levels, leg: 0.3, beam: 0.2, brace: 0.2, bracing: 'crossed' });
    levels.slice(1, -1).forEach(y => outside.deck(RED, RED, rectangle(lift, 1.4), y, { thickness: 0.12 }));
  });
  for (const y of levels.slice(1, -1)) kit.window(DARK_GREY, [(back + front - lift) / 2, y + 1.7, half + 0.03], [0, 0, 1], 1.3, 1);

  addLauncherSide(kit, levels, front, depth);
  addRoof(kit, height, width, depth);
  kit.prism(CONCRETE, rectangle(width + 3, depth + 3), -1.6, 0.12);
  return kit;
}

// ─── The launcher; the rocket's axis is at the origin ────────

export interface MuLauncherSpec {
  kind: 'mu-launcher';
  height: number;
  /** Everything from side to side. */
  width: number;
}

const DECK = 8.8; // where the rocket stands
const ARM_X = 3.1; // from the rocket's axis to the arm's foot
const LEAN = Math.tan((4.5 * Math.PI) / 180); // the arm tilts away from the rocket

export function buildMuLauncher({ height }: MuLauncherSpec): Kit {
  const kit = new Kit();
  const armAt = (y: number, z = 0): Point => [-ARM_X - (y - DECK) * LEAN, y, z];

  // Turntable, and the box on which the rocket stands, open below its nozzle
  kit.shell(DARK_GREY, [[5.2, 0], [5.2, 0.7], [4.6, 0.9], [0, 0.9]], { sides: 48 });
  for (const z of [-2, 2]) kit.prism(ARM_RED, rectangle(4.8, 0.7, [0, z]), 0.8, DECK);
  kit.prism(ARM_RED, rectangle(0.7, 4.7, [-2.2, 0]), 0.8, DECK);
  kit.shell(ARM_RED, [[1.7, DECK - 1], [2.5, DECK - 1], [2.5, DECK], [1.7, DECK], [1.7, DECK - 1]], { sides: 40 });
  for (const z of [-2.4, 2.4]) kit.railing(GALVANISED, [[2.4, DECK, z], [-2.4, DECK, z]]);

  // The arm: a box girder with white bands, each with a black stripe
  const [wide, thick] = [1.9, 1.8];
  const band = (surface: Surface, y: number, reach: number, swell: number) =>
    kit.girder(surface, armAt(y - reach), armAt(y + reach), wide + swell, thick + swell);
  kit.girder(ARM_RED, armAt(5), armAt(height), wide, thick);
  for (const share of [0.45, 0.6, 0.745, 0.895]) {
    band(WHITE, height * share, 0.85, 0.04);
    band(BLACK, height * share, 0.32, 0.08);
  }
  band(WHITE, height - 1.3, 0.7, 0.04);

  // Jacks that tilt it, and the frame they stand on
  const grip = armAt(height * 0.6);
  for (const z of [-1.3, 1.3]) {
    kit.pipe(ARM_RED, [-7, 1.2, z], [grip[0] - 1, grip[1], z], 0.34, { sides: 18 });
    kit.girder(ARM_RED, [-9.5, 3, z], [-2.2, 6.6, z], 0.5, 1.1);
    kit.girder(ARM_RED, [-9.5, 1, z], [-2.2, 1.2, z], 0.5, 0.8);
    kit.bar(ARM_RED, [-9.5, 0, z], [-9.5, 3.4, z], 0.5);
  }
  kit.deck(ARM_RED, ARM_RED, rectangle(3, 4.6, [-10.6, 0]), 3.4);
  for (const z of [-2, 2]) kit.bar(ARM_RED, [-11.8, 0, z], [-11.8, 3.3, z], 0.22);
  kit.prism(CONCRETE, rectangle(17, 12, [-3.5, 0]), -1.6, 0.05);
  return kit;
}
