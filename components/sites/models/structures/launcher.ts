/** What a rocket stands on. */

import type { Point } from '../assembly';
import { Kit, type Outline } from '../kit';
import { CONCRETE, DARK_GREY, GALVANISED, painted, sheeted, type Surface } from '../surfaces';
import { addFramework, addStairs, rectangle, uprightLegs } from './framework';

/** Sizes from NASA's Mobile Launcher 1 fact sheet. */
const ML1 = { height: 121.9, length: 50.3, width: 41.1, baseHeight: 7.6, deck: 14.3, tower: 105.2, side: 12.2, holeWidth: 10.4, holeLength: 19.5, floor: 6.1 };
export const MOBILE_LAUNCHER_DECK = ML1.deck;

/** A slab with a rectangular opening, seen from all sides. */
export function addSlab(kit: Kit, surface: Surface, [width, depth]: readonly [number, number], [holeWidth, holeDepth]: readonly [number, number], low: number, high: number, [x, z]: readonly [number, number] = [0, 0]): void {
  kit.prism(surface, rectangle(width, depth, [x, z]), low, high, null);
  const hole: Outline = [...rectangle(holeWidth, holeDepth)].reverse();
  kit.prism(surface, hole, low, high, null);
  const [w, e, n, s] = [x - width / 2, x + width / 2, z - depth / 2, z + depth / 2];
  const [hw, hd] = [holeWidth / 2, holeDepth / 2];
  const strips: Outline[] = [
    [[w, n], [w, s], [-hw, s], [-hw, n]], [[hw, n], [hw, s], [e, s], [e, n]],
    [[-hw, hd], [-hw, s], [hw, s], [hw, hd]], [[-hw, n], [-hw, -hd], [hw, -hd], [hw, n]],
  ];
  for (const strip of strips) kit.plate(surface, strip, high).underside(surface, strip, low);
}

/** The rocket stands at the origin, on the deck; the tower rises to its north. */
export function buildMobileLauncher(): Kit {
  const kit = new Kit();
  const steel = painted('#8d9498');
  const plating = sheeted('#969da1', { width: 3, height: 2.5, seam: 0.05, roughness: 0.55, dirt: 0.9 });
  const under = ML1.deck - ML1.baseHeight;
  const towerZ = -(ML1.holeLength / 2 + ML1.side / 2 + 3);
  const centreZ = towerZ + ML1.side / 2 + 6;
  addSlab(kit, plating, [ML1.width, ML1.length], [ML1.holeWidth, ML1.holeLength], under, ML1.deck, [0, centreZ]);
  // Girders stiffen the sides of the base
  for (const side of [-1, 1]) {
    const x = (side * ML1.width) / 2;
    for (let k = 0; k <= 16; k++) kit.bar(steel, [x + side * 0.2, under, centreZ - ML1.length / 2 + (k * ML1.length) / 16], [x + side * 0.2, ML1.deck, centreZ - ML1.length / 2 + (k * ML1.length) / 16], 0.35, 0.4, { isOpen: true });
    const z = centreZ + (side * ML1.length) / 2;
    for (let k = 0; k <= 13; k++) kit.bar(steel, [-ML1.width / 2 + (k * ML1.width) / 13, under, z + side * 0.2], [-ML1.width / 2 + (k * ML1.width) / 13, ML1.deck, z + side * 0.2], 0.4, 0.35, { isOpen: true });
  }
  const [w, l] = [ML1.width / 2, ML1.length / 2];
  kit.railing(GALVANISED, ([[-w, ML1.deck, centreZ + l], [w, ML1.deck, centreZ + l], [w, ML1.deck, centreZ - l], [-w, ML1.deck, centreZ - l]] as Point[]), { isClosed: true });
  // The six mounts it rests on at the pad
  for (const x of [-19.3, 19.3]) for (const z of [centreZ - 14, centreZ, centreZ + 14]) {
    kit.shell(steel, [[1.5, 0], [1.1, 1], [1.1, under - 0.8], [1.6, under]], { sides: 20, centre: [x, 0, z] });
  }
  // Posts under the boosters
  for (const x of [-1, 1]) for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
    const px = x * 6.1 + dx;
    if (Math.abs(px) > ML1.holeWidth / 2) kit.box(steel, [px, ML1.deck + 0.5, dz], [0.9, 1, 0.9]);
  }
  kit.at([0, ML1.deck, towerZ], 0, tower => addUmbilicalTower(tower, steel, towerZ));
  return kit;
}

/** Floors every 6.1 m, a lift, and the arms that part from the rocket as it leaves. */
function addUmbilicalTower(kit: Kit, steel: Surface, towerZ: number): void {
  const levels = Array.from({ length: Math.round(ML1.tower / ML1.floor) + 1 }, (_, k) => (k * ML1.tower) / Math.round(ML1.tower / ML1.floor));
  addFramework(kit, steel, { legsAt: uprightLegs(ML1.side, ML1.side), levels, leg: 0.8, beam: 0.55, brace: 0.42, bracing: 'peaks' });
  levels.slice(1).forEach(y => kit.deck(steel, GALVANISED, rectangle(ML1.side + 0.8, ML1.side + 0.8), y, { thickness: 0.24 }));
  kit.prism(sheeted('#a5abae', { width: 1, height: 3, rib: 0.25 }), rectangle(5, 3, [0, -3.2]), 0, ML1.tower + 2.6);
  addStairs(kit, steel, GALVANISED, levels, { x: -5, z: 0.6, length: 4.4 });
  const toRocket = -towerZ - 4.2; // to the skin of the 8.4 m core
  for (const [height, x, width, depth] of [[15, 3.4, 1.6, 2.2], [44, -3, 1.8, 2.4], [58, 3, 1.8, 2.4], [70, -2.6, 2, 2.6], [83, 2.6, 1.6, 2.2]] as const) {
    kit.truss(steel, [x, height, ML1.side / 2], [x * 0.35, height, toRocket], { width, depth, endWidth: width * 0.8, endDepth: depth * 0.8, bays: 6, chord: 0.24 });
    for (const shift of [-0.5, 0, 0.5]) kit.pipe(GALVANISED, [x + shift, height - depth * 0.3, ML1.side / 2 - 2], [x * 0.35 + shift * 0.7, height - depth * 0.25, toRocket], 0.17, { sides: 10 });
  }
  // Crew arm with its cabin
  kit.truss(steel, [0, 81.5, ML1.side / 2], [0, 81.5, toRocket - 2], { width: 2.6, depth: 3, bays: 6, chord: 0.2, isCrossed: true });
  kit.box(sheeted('#dfe2e2', { width: 1.2, height: 3 }), [0, 81.5, toRocket - 1.2], [4.4, 3.4, 3.6]);
  kit.pipe(painted('#e6e8e8'), [0, ML1.tower + 2.6, 0], [0, ML1.height - ML1.deck + 14, 0], 0.18, { endRadius: 0.06 });
}

export interface LaunchMountSpec {
  kind: 'launch-mount';
  /** How far the rocket's foot is above the ground. */
  deck: number;
  shape: { width: number; depth: number; hole: [number, number] } | { radius: number; opening: number; legs: number };
}

/** A steel table or ring over the flame trench. */
export function buildLaunchMount({ deck, shape }: LaunchMountSpec): Kit {
  const kit = new Kit();
  const steel = painted('#6f7578');
  if ('radius' in shape) {
    const { radius, opening, legs } = shape;
    const drop = 3.4;
    const plating = sheeted('#777d80', { width: 2, height: 1.7, seam: 0.04, dirt: 1 });
    kit.shell(plating, [[radius, deck - drop], [radius, deck]], { sides: 72 });
    kit.shell(plating, [[opening, deck - drop], [opening, deck]], { sides: 72, isInside: true });
    kit.shell(steel, [[radius, deck], [opening, deck]], { sides: 72 }).shell(steel, [[opening, deck - drop], [radius, deck - drop]], { sides: 72 });
    kit.around(legs, leg => {
      leg.pipe(CONCRETE, [(radius + opening) / 2, -2, 0], [(radius + opening) / 2, deck - drop, 0], 1.05, { sides: 28 });
    }, Math.PI / legs);
    kit.railing(GALVANISED, Array.from({ length: 40 }, (_, k) => [Math.cos((k / 40) * 2 * Math.PI) * radius, deck, Math.sin((k / 40) * 2 * Math.PI) * radius] as Point), { isClosed: true });
    return kit;
  }
  const { width, depth, hole } = shape;
  const plating = sheeted('#8b8f8e', { width: 2.4, height: 1.2, seam: 0.04, dirt: 1 });
  addSlab(kit, plating, [width, depth], hole, Math.max(0, deck - 2.2), deck);
  for (const x of [-0.44, -0.15, 0.15, 0.44]) for (const z of [-0.4, 0.4]) kit.box(DARK_GREY, [x * width, deck * 0.2, z * depth], [1.3, deck, 1.3]);
  const [w, d] = [width / 2, depth / 2];
  kit.railing(GALVANISED, [[-w, deck, -d], [-w, deck, d], [w, deck, d], [w, deck, -d]], { isClosed: true });
  return kit;
}
