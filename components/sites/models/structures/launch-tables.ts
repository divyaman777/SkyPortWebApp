/**
 * launch-tables.ts
 *
 * What rockets stand on where nobody publishes a drawing: a steel table over a
 * wedge that parts the flame. Where a pad has a big platform on wheels or a
 * concrete pedestal, that is drawn instead.
 */

import type { Point } from '../assembly';
import { Kit } from '../kit';
import { CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, painted, sheeted, type Surface } from '../surfaces';
import { rectangle } from './framework';
import { addSlab } from './launcher';

export interface LaunchTableSpec {
  kind: 'launch-table';
  /** How far the rocket's foot is above the ground. */
  deck: number;
  width: number;
  depth: number;
  /** Side of the square opening under the engines. */
  opening: number;
  /** A box as high as itself on wheels or posts, solid concrete, or a table on four legs. */
  body?: 'platform' | 'pedestal';
  color?: string;
  /** Towers for cables and pipes that stand on it or right beside it; `height` counts from the ground. */
  masts?: { at: readonly [number, number]; height: number; side: number; color: string }[];
}

type Mast = NonNullable<LaunchTableSpec['masts']>[number];

/** Sheeted all the way up, with cable trays towards the rocket and an arm near its top. */
function addMast(kit: Kit, { at: [x, z], height, side, color }: Mast, foot: number): void {
  const plan = rectangle(side, side, [x, z]);
  kit.prism(sheeted(color, { width: side / 3, height: 4, rib: 0.2, dirt: 0.4 }), plan, foot, height);
  const [towards, reach] = [-Math.sign(x) || 1, Math.max(1.5, Math.abs(x) - side / 2 - 2.6)];
  const face = x + (towards * side) / 2;
  for (const shift of [-0.25, 0, 0.25]) kit.bar(GALVANISED, [face + towards * 0.15, foot, z + shift * side], [face + towards * 0.15, height - 2, z + shift * side], 0.22);
  for (const share of [0.55, 0.78]) {
    const y = foot + (height - foot) * share;
    kit.truss(DARK_GREY, [face, y, z], [face + towards * reach, y, z * 0.4], { width: 1, depth: 1.4, bays: 4, chord: 0.14 });
  }
  kit.railing(GALVANISED, plan.map(([px, pz]) => [px, height, pz] as Point), { isClosed: true });
}

/** Two slopes that meet under the engines, and lead the flame out along x. */
function addFlameWedge(kit: Kit, steel: Surface, opening: number, height: number): void {
  const [reach, half] = [opening * 0.95, opening * 0.62];
  for (const side of [-1, 1]) {
    const point = (u: number, v: number): Point => {
      const out = 1 - v;
      // Steep at the top, level at the foot
      return [side * out * reach, 0.05 + height * Math.pow(1 - out, 1.8), (side > 0 ? 1 - 2 * u : 2 * u - 1) * half];
    };
    kit.sheet(steel, point, 1, 8, (u, v) => [u * half * 2, v * reach]);
  }
  for (const z of [-half, half]) kit.bar(DARK_GREY, [-reach, 0.35, z], [reach, 0.35, z], 0.18, 0.7);
}

export function buildLaunchTable({ deck, width, depth, opening, body, color = '#7c8386', masts = [] }: LaunchTableSpec): Kit {
  const kit = new Kit();
  const steel = painted(color);
  const plating = sheeted(color, { width: 2.2, height: 1.6, seam: 0.04, roughness: 0.6, dirt: 1 });
  if (body === 'pedestal') {
    const concrete = sheeted('#b1ada2', { width: 3, height: 2, seam: 0.04, roughness: 0.92, dirt: 1 });
    addSlab(kit, concrete, [width, depth], [opening, opening], 0, deck);
  } else {
    const thick = body === 'platform' ? Math.min(deck * 0.62, 5) : Math.min(1.1, deck * 0.45);
    addSlab(kit, plating, [width, depth], [opening, opening], deck - thick, deck);
    const posts = body === 'platform' ? [-0.42, -0.14, 0.14, 0.42] : [-0.42, 0.42];
    for (const x of posts) for (const z of [-0.42, 0.42]) {
      kit.box(steel, [x * width, (deck - thick) / 2, z * depth], [0.9, deck - thick, 0.9]).box(CONCRETE, [x * width, 0.2, z * depth], [1.7, 0.5, 1.7]);
    }
    for (const z of [-0.42, 0.42]) kit.bar(steel, [-0.42 * width, 0.6, z * depth], [0.42 * width, deck - thick, z * depth], 0.2).bar(steel, [0.42 * width, 0.6, z * depth], [-0.42 * width, deck - thick, z * depth], 0.2);
  }
  addFlameWedge(kit, sheeted('#6a5f55', { width: 1.5, height: 1.5, seam: 0.05, roughness: 0.75, dirt: 1 }), opening, deck * 0.68);
  masts.forEach(mast => addMast(kit, mast, Math.abs(mast.at[0]) < width / 2 ? deck : 0));
  // Blocks that hold the rocket down, a service box, and the way up
  const hold = opening / 2 + 0.35;
  for (const [x, z] of [[hold, 0], [-hold, 0], [0, hold], [0, -hold]]) kit.box(steel, [x, deck + 0.3, z], [0.7, 0.6, 0.7]);
  kit.box(LIGHT_GREY, [width * 0.36, deck + 0.7, -depth * 0.36], [1.4, 1.4, 0.9]);
  const [w, d] = [width / 2, depth / 2];
  kit.railing(GALVANISED, [[-w, deck, -d], [-w, deck, d], [w, deck, d], [w, deck, -d]], { isClosed: true });
  kit.stair(steel, GALVANISED, [-w * 0.2, 0, d + 0.7 + deck * 1.1], [-w * 0.2, deck, d + 0.1], 1);
  return kit;
}
