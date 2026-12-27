/**
 * millimetre.ts
 *
 * A telescope for waves of a few millimetres: its steelwork hides behind
 * insulated panels, so that Sun and wind cannot bend it.
 */

import { Kit } from '../kit';
import { addFrustum, newMount, rectangle, type Mount } from '../mounts';
import { addFocus, addMirror, addReceiverCone, panelRings, surfaceAt, type Bowl } from '../reflector';
import { steerable, type SteerableModel } from '../steerable';

import { CONCRETE, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, sheeted, WHITE, type Surface } from '../surfaces';
import type { AntennaSizes } from './sizes';

/** Flat insulated panels from the hub to the rim, and a band round it. */
function addShellBack(kit: Kit, bowl: Bowl, { sides, hub, low, band, surface }: { sides: number; hub: number; low: number; band: number; surface: Surface }): void {
  const rim = surfaceAt(bowl, bowl.radius);
  const outer = bowl.radius * 1.03;
  addFrustum(kit, surface, sides, [rim - band, outer * 0.985], [rim + 0.25, outer]);
  addFrustum(kit, surface, sides, [low, hub], [rim - band, outer * 0.985]);
  kit.shell(LIGHT_GREY, [[outer * 1.001, rim + 0.25], [bowl.radius * 0.985, rim + 0.25]], { sides });
}

const PANELS = sheeted('#e9e8e2', { width: 2.4, height: 2.6, seam: 0.03, dirt: 0.4 });

function iramTower(axle: number): Mount {
  const { fixed, turning } = newMount();
  const [foot, skirt, neck, top] = [9.6, 4.6, 3.1, 11.6];
  fixed.shell(CONCRETE, [[foot + 1.2, -2], [foot + 1.2, 0.1], [0, 0.1]], { sides: 36 });
  addFrustum(fixed, PANELS, 12, [0, foot], [skirt, foot * 0.94], Math.PI / 12);
  addFrustum(fixed, PANELS, 12, [skirt, foot * 0.94], [top - 1.6, neck], Math.PI / 12);
  fixed.shell(PANELS, [[neck, top - 1.7], [neck, top]], { sides: 36 });
  fixed.shell(LIGHT_GREY, [[neck + 0.25, top - 0.5], [neck + 0.25, top], [neck, top]], { sides: 36 });
  fixed.door(painted('#8b9498'), OFF_WHITE, [0, 0.1, foot * 0.966 - 0.02], [0, 0, 1], 1.4, 2.3);
  fixed.ladder(GALVANISED, [neck + 0.2, top - 2, 0], [neck + 0.2, top, 0], [1, 0, 0]);

  // The cabin with the receivers: chamfered below, open for the dish above
  const [half, depth] = [6.6, 8.4];
  const profile = [[-4, top], [4, top], [half, top + 2.8], [half, axle + 1.6], [half - 1.6, axle + 3.2], [1.6 - half, axle + 3.2], [-half, axle + 1.6], [-half, top + 2.8]] as const;
  profile.forEach(([x, y], k) => {
    const [nx, ny] = profile[(k + 1) % profile.length];
    turning.quad(PANELS, [x, y, depth / 2], [x, y, -depth / 2], [nx, ny, -depth / 2], [nx, ny, depth / 2]);
  });
  for (const face of [1, -1]) {
    const z = (face * depth) / 2;
    const steps = [[-4, top, -half, top + 2.8], [-half, top + 2.8, -half, axle + 1.6], [-half, axle + 1.6, 1.6 - half, axle + 3.2]] as const;
    for (const [x, y, nx, ny] of steps) {
      const [a, b, c, d] = [[x, y, z], [-x, y, z], [-nx, ny, z], [nx, ny, z]] as const;
      if (face > 0) turning.quad(PANELS, a, b, c, d);
      else turning.quad(PANELS, b, a, d, c);
    }
  }
  turning.pipe(LIGHT_GREY, [0, top - 0.02, 0], [0, top + 0.3, 0], neck - 0.2, { sides: 36, isCapped: true });
  turning.window(OFF_WHITE, [-2, top + 5, depth / 2], [0, 0, 1], 1, 0.9).door(painted('#b8bdbd'), LIGHT_GREY, [2, top + 3.6, depth / 2], [0, 0, 1]);
  turning.deck(GALVANISED, WHITE, rectangle(5, 1.4, [1.4, depth / 2 + 0.7]), top + 3.6, { rails: [0, 1, 3] });
  return { fixed, turning };
}

/** IRAM's 30 m telescope on Pico Veleta: 420 panels, everything clad and heated against ice. */
export function iram30({ diameter, subreflector = 2 }: AntennaSizes): SteerableModel {
  const axle = 20.4;
  const bowl: Bowl = { radius: diameter / 2, focal: diameter * 0.35, vertex: 5.4 };
  const { fixed, turning } = iramTower(axle);
  const dish = new Kit();
  addMirror(dish, bowl, { panels: { ...panelRings(bowl.radius, 7, 60, { hole: 1 }), counts: [20, 40, 60, 60, 80, 80, 80], seam: 0.01 }, color: '#e8ebec', hole: 1 });
  addShellBack(dish, bowl, { sides: 20, hub: 5.6, low: -1, band: 3.1, surface: PANELS });
  const top = addFocus(dish, bowl, { legs: 4, foot: bowl.radius * 0.6, mirror: subreflector, mirrorHeight: bowl.focal * 0.95, leg: 0.62, kind: 'tube', cabin: { width: 2.4, height: 2, sides: 20 }, sides: 28 });
  addReceiverCone(dish, bowl, { width: 1.9, height: 0.5, top: 1.7 });
  dish.shell(PANELS, [[0, -1], [5.6, -1]], { sides: 20 });
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: axle + top, radius: bowl.radius });
}
