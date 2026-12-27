/** Halls: assembly buildings, hangars and gantries that roll away from the rocket. */

import { Kit } from '../kit';
import { DARK_GREY, GALVANISED, glass, sheeted, WHITE } from '../surfaces';
import { rectangle } from './framework';

export interface BuildingSpec { kind: 'building'; height: number; width: number; depth: number; color?: string; door?: boolean }

export function buildBuilding({ height, width, depth, color = '#dfe2e2', door = true }: BuildingSpec): Kit {
  const kit = new Kit();
  const wall = sheeted(color, { width: 1.1, height: Math.min(12, height / 2), rib: 0.28, roughness: 0.55, dirt: 0.7 });
  const trim = sheeted('#8d9396', { width: 2, height: 2 });
  kit.prism(wall, rectangle(width, depth), -1.5, height, sheeted('#b9bcba', { width: 2, height: 8, dirt: 1 }));
  // A parapet hides the edge of the roof, a plinth meets the ground
  kit.prism(trim, rectangle(width + 0.3, depth + 0.3), height - 0.3, height + 1, null).prism(trim, [...rectangle(width - 0.2, depth - 0.2)].reverse(), height, height + 1, null);
  kit.prism(sheeted('#9b978d', { width: 4, height: 1.4 }), rectangle(width + 0.24, depth + 0.24), -1.5, 1.1, null);
  if (door) {
    // Leaves that slide up or aside, in a deep frame
    const [opening, high] = [Math.min(width * 0.56, 18), height * 0.82];
    const leaf = sheeted('#a7adb0', { width: opening / 2, height: high / 7, seam: 0.12, roughness: 0.5, dirt: 0.9 });
    const z = depth / 2 + 0.12;
    kit.quad(leaf, [-opening / 2, 0, z], [opening / 2, 0, z], [opening / 2, high, z], [-opening / 2, high, z]);
    for (const x of [-opening / 2 - 0.5, opening / 2 + 0.5]) kit.box(DARK_GREY, [x, high / 2, z + 0.2], [1, high, 0.8]);
    kit.box(DARK_GREY, [0, high + 0.5, z + 0.2], [opening + 2, 1, 0.8]);
  }
  for (const side of [-1, 1]) {
    kit.door(DARK_GREY, WHITE, [side * (width / 2 + 0.1), 0, depth * 0.3], [side, 0, 0], 1.2, 2.3);
    kit.window(WHITE, [side * (width / 2 + 0.1), 3.6, -depth * 0.1], [side, 0, 0], 4, 1.2, { panes: 3, pane: glass() });
    // Outdoor stairs up to the roof
    kit.ladder(GALVANISED, [side * (width / 2 + 0.35), 0.2, -depth * 0.38], [side * (width / 2 + 0.35), height + 1, -depth * 0.38], [side, 0, 0], true);
  }
  const vents = Math.max(2, Math.round((width * depth) / 400));
  for (let k = 0; k < Math.min(8, vents); k++) kit.box(GALVANISED, [((k % 4) - 1.5) * width * 0.2, height + 0.9, (Math.floor(k / 4) - 0.5) * depth * 0.4], [2.4, 1.8, 2]);
  return kit;
}
