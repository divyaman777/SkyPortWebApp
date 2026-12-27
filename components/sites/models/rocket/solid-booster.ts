/**
 * The solid booster of the Space Shuttle and, one segment longer, of the Space
 * Launch System. Skirt, cone and cases have the sizes of NASA's SLS model
 * (scripts/build-rocket-models.mjs), whose brackets show where the skin is.
 */

import { addEngines } from './engines';
import { around, spread, type Kit } from './kit';
import { raised, roundedCone } from './noses';
import { addDuct, addHeatShield, addJoint, addSplitLine, FINISHES } from './parts';

export const BOOSTER_RADIUS = 1.855;
const SKIRT = { radius: 2.69, base: 1.35, top: 4.6 };
const CONE = 5.55;
const [WHITE, BLACK] = [FINISHES.white[1], '#151618'];

interface SolidBooster {
  /** Heights of the nose cone's foot and of the joints between the cases, metres. */
  cone: number;
  joints: readonly number[];
  /** The left-hand booster of a pair wears a black band. */
  isBanded: boolean;
  /** Black rings beside the joints. */
  hasLines: boolean;
}

/** Stands at the origin; the vehicle it lifts is on its north side. */
export function addSolidBooster(kit: Kit, { cone, joints, isBanded, hasLines }: SolidBooster): void {
  const r = BOOSTER_RADIUS;
  const smooth = { segments: 72 };
  const ring = (hex: string, from: number, to: number, out: number) => kit.revolve('paint', hex, [[r, from], [r + out, from + 0.02], [r + out, to - 0.02], [r, to]], smooth);
  kit.revolve('paint', WHITE, [[SKIRT.radius, SKIRT.base], [SKIRT.radius, SKIRT.base + 0.22], [r + 0.05, SKIRT.top], [r, SKIRT.top + 0.05], [r, cone]], smooth);
  kit.revolve('paint', WHITE, raised(roundedCone(r, CONE, 0.3), cone), smooth);
  addHeatShield(kit, SKIRT.radius, SKIRT.base, [], '#46403a');
  addEngines(kit, [{ engine: 'booster-nozzle', count: 1 }], 0);
  for (const height of joints) {
    addJoint(kit, r, height, WHITE, 72);
    if (hasLines) ring(BLACK, height + 0.09, height + 0.2, 0.016);
  }
  addJoint(kit, r, cone, WHITE, 72);
  if (isBanded) ring(BLACK, cone - 0.55, cone - 0.1, 0.008);
  for (const height of [6.4, 11.8, 14.8, 20.2, 22.9]) ring(WHITE, height, height + 0.13, 0.03);
  addSplitLine(kit, [[r, joints[joints.length - 1]], [r, cone]], 45, WHITE);
  addDuct(kit, FINISHES.white, 0, r, SKIRT.top + 0.4, joints[joints.length - 1], 0.42, 0.13);
  // Posts that hold the booster down until it lights
  for (const heading of spread(4, 45)) {
    const [x, y, z] = around(SKIRT.radius - 0.06, heading, SKIRT.base + 0.42);
    kit.box('paint', WHITE, [x, y, z], [0.62, 0.95, 0.4], heading);
  }
}
