/**
 * The shroud of Long March 2F that carries Shenzhou: folded grid fins, vents and
 * the tower that pulls the crew away. Proportions after the portrait of the
 * vehicle of 2021 (Wikimedia Commons, CZ-2F rendering) at the published height.
 */

import * as THREE from 'three';
import { around, spread, type Kit, type Profile } from './kit';
import { raised, roundedCone } from './noses';
import { addBand, addGridFin, addJoint, addSplitLine, addVents, FINISHES } from './parts';
import type { Bench } from './stack';

/** Shares of the shroud's length, from its foot to the tip of the tower. */
const PART = { band: 0.47, shoulder: 0.49, neck: 0.662, collar: 0.815, upper: 0.9 };
const TOWER = 0.34;
const [WHITE, RED] = [FINISHES.white[1], '#7a1f22'];

/** Four small nozzles that point down and away from the tower. */
function addTowerNozzles(kit: Kit, height: number, size: number): void {
  for (const heading of spread(4, 45)) {
    kit.at(around(TOWER * 0.7, heading, height), heading, () => kit.within(new THREE.Matrix4().makeRotationX(2.45), () => {
      kit.revolve('paint', RED, [[size * 0.45, 0], [size * 0.4, size * 0.5], [size, size * 2.2]], { segments: 20 });
    }));
  }
}

export function addCrewShroud({ kit, shape, levels }: Bench): void {
  const { length, diameter } = shape.nose;
  const [r, base] = [diameter / 2, levels[levels.length - 1].top];
  const at = (share: number) => base + share * length;
  const outline: Profile = [[r, base], [r, base + 5.6], [r * 0.93, base + 6.3], [r * 0.93, at(PART.shoulder)], [TOWER + 0.1, at(PART.neck)], [TOWER, at(PART.neck) + 0.3]];
  kit.revolve('paint', WHITE, outline, { segments: 80 });
  addJoint(kit, r, base, WHITE);
  addBand(kit, r * 0.93, at(PART.band), 0.45, 'navy');
  for (const heading of [90, 270]) addSplitLine(kit, outline.slice(0, 5), heading, WHITE);
  addVents(kit, r, base + 0.2, 12, 0.06, WHITE);
  for (const heading of spread(4, 0)) addGridFin(kit, heading, r + 0.05, base + 3.9, { width: 1.65, height: 2, depth: 0.16, cells: 8, hex: '#d9dbda' });
  const top = shape.height;
  kit.revolve('paint', WHITE, [[TOWER, at(PART.neck)], [TOWER, at(PART.collar)], [TOWER * 0.72, at(PART.collar) + 0.5], [TOWER * 0.72, at(PART.upper) + 0.6], [TOWER * 0.5, at(PART.upper) + 0.8]], { segments: 36 });
  kit.revolve('paint', WHITE, raised(roundedCone(TOWER * 0.5, top - at(PART.upper) - 0.8, 0.04), at(PART.upper) + 0.8), { segments: 36 });
  addTowerNozzles(kit, at(PART.collar), 0.2);
  addTowerNozzles(kit, at(PART.upper) + 0.5, 0.1);
}
