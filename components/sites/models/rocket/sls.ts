/**
 * Space Launch System, Block 1. Walls drawn around NASA's own hardware model
 * (scripts/build-rocket-models.mjs): their radii are where its brackets and
 * rivets touch the skin. Colours, joints and markings after NASA's photographs
 * of the rollout of 17 January 2026 (SLS_KSC_Artemis II Rollout 1172026_26).
 */

import * as THREE from 'three';
import { addEngines } from './engines';
import { around, type Kit } from './kit';
import { block, checks, nasaMeatball, nasaWorm, turned } from './logos';
import type { Markings } from './markings';
import { raised, roundedCone } from './noses';
import { addHeatShield, addJoint, FINISHES } from './parts';
import { addSolidBooster, BOOSTER_RADIUS } from './solid-booster';
import type { Bench } from './stack';

export const SLS_HARDWARE = 'sls-block-1';

const CORE = 4.16;
const FOAM = { hydrogen: '#98501a', oxygen: '#7f401c', ribs: '#75391a', trim: '#cb8c35', adapter: '#cc8a34' };
const SMOOTH = { segments: 96 };
const WHITE = FINISHES.white[1];

/** Heights above the pad, metres. */
const LEVEL = { engineSection: 5.4, intertank: 45, oxygenTank: 51.7, forwardSkirt: 60.9, adapter: 64.12, upperStage: 72.22, spacecraft: 75.27, serviceModule: 76.79, abortCover: 85.6 };
const ENGINE_EXIT = 0.83;
const BOOSTER_AXIS = 6.185;
const BOOSTER = { cone: 48.45, joints: [9.3, 17.4, 25.55, 33.7, 41.8, 45.5] };

/** A ring of paler foam, sprayed by hand over the bolts of a joint. */
function addFoamCollar(kit: Kit, height: number, width: number): void {
  kit.revolve('foam', FOAM.trim, [[CORE, height - width / 2], [CORE + 0.09, height - width * 0.36], [CORE + 0.09, height + width * 0.36], [CORE, height + width / 2]], SMOOTH);
}

function addCore(kit: Kit, marks: Markings): void {
  kit.revolve('foam', FOAM.hydrogen, [[CORE, LEVEL.engineSection], [CORE, LEVEL.intertank]], SMOOTH);
  kit.ribs('foam', FOAM.ribs, [CORE - 0.02, CORE - 0.02], LEVEL.intertank, LEVEL.oxygenTank - LEVEL.intertank, 144, 0.045);
  kit.revolve('foam', FOAM.oxygen, [[CORE, LEVEL.oxygenTank], [CORE, LEVEL.forwardSkirt]], SMOOTH);
  kit.ribs('foam', FOAM.ribs, [CORE - 0.02, CORE - 0.02], LEVEL.forwardSkirt, LEVEL.adapter - LEVEL.forwardSkirt, 144, 0.045);
  addFoamCollar(kit, LEVEL.intertank, 1.15);
  addFoamCollar(kit, LEVEL.oxygenTank, 1.05);
  addFoamCollar(kit, LEVEL.forwardSkirt, 0.9);
  addFoamCollar(kit, LEVEL.adapter, 0.6);
  addHeatShield(kit, CORE, LEVEL.engineSection, [], '#d8d5ce');
  // Oxygen runs down outside the hydrogen tank, in the brackets of NASA's model
  for (const heading of [0, 180]) {
    kit.pipe('foam', FOAM.trim, [[46.7, 0.3], [46.1, 0.34], [30, 0.34], [10.5, 0.34], [9.4, 0.25], [8.6, -0.3]].map(([height, out]) => around(CORE + out, heading, height)), 0.24, 16);
  }
  for (const heading of [22, 202]) {
    marks.place('target', checks(2, 2), [1.05, 1.05], { radius: CORE, heading: heading - 38, base: 26 });
    marks.place('target', checks(2, 2), [1.05, 1.05], { radius: CORE + 0.05, heading: heading - 22, base: 62.2 });
  }
}

/** Upper stage, spacecraft and the tower that would pull the crew away. */
function addSpacecraft({ kit, marks, shape }: Bench): void {
  kit.revolve('paint', WHITE, [[2.5, LEVEL.upperStage - 0.1], [2.53, LEVEL.upperStage], [2.53, LEVEL.spacecraft]], SMOOTH);
  kit.revolve('riveted', WHITE, [[2.53, LEVEL.spacecraft], [2.68, LEVEL.spacecraft + 0.12], [2.68, LEVEL.serviceModule]], SMOOTH);
  kit.revolve('paint', WHITE, [[2.66, LEVEL.serviceModule], [2.66, 82.3]], SMOOTH);
  addJoint(kit, 2.68, LEVEL.serviceModule, WHITE, 96);
  addJoint(kit, 2.67, 81.1, WHITE, 96);
  const top = shape.height;
  // The cover flares into the tower
  const flare = Array.from({ length: 9 }, (_, k) => [1.12 - 0.66 * Math.sin((k / 8) * (Math.PI / 2)), LEVEL.abortCover + 2.7 * (k / 8) ** 1.25] as const);
  kit.revolve('paint', WHITE, [...flare, [0.455, 90.2], [0.455, 95.4]], { segments: 48 });
  kit.revolve('paint', WHITE, raised(roundedCone(0.455, top - 95.4, 0.1), 95.4), { segments: 48 });
  for (const height of [89.6, 92.1, 93.6, 95.4]) addJoint(kit, 0.455, height, WHITE, 48);
  for (const heading of [20, 200]) marks.place('meatball', nasaMeatball, [1.5, 1.25], { radius: 2.62, topRadius: 2.5, heading, base: 82.5 });
}

/** Checks for the tracking cameras and NASA's name of 1975, on the side that faces the core's flanks. */
function addBoosterMarks(marks: Markings): void {
  for (const heading of [-62, 62]) {
    const at = (base: number, offset = 0) => ({ radius: BOOSTER_RADIUS, heading: heading + offset, base });
    marks.place('worm', turned(nasaWorm), [1.75, 7.4], at(21.5));
    for (const base of [42.7, 31.3, 14.9]) marks.place('strip', checks(12, 2), [3.6, 0.6], at(base));
    for (const base of [43.9, 13.3]) marks.place('pair', checks(2, 2), [0.8, 0.8], at(base, 8));
    const inward = Math.sign(heading) * 40;
    for (const base of [33.9, 26, 21.4, 17.6]) {
      marks.place('dash', block('#141517'), [0.27, 1.75], at(base, inward - 4.2));
      marks.place('dash', block('#141517'), [0.27, 1.75], at(base + 1.75, inward + 4.2));
    }
  }
}

export function buildSls(bench: Bench): void {
  const { kit, marks } = bench;
  addCore(kit, marks);
  addSpacecraft(bench);
  for (const heading of [90, 270]) {
    const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading)).setPosition(...around(BOOSTER_AXIS, heading));
    kit.within(matrix, () => marks.within(matrix, () => {
      addSolidBooster(kit, { ...BOOSTER, isBanded: heading === 270, hasLines: true });
      addBoosterMarks(marks);
    }));
    // Thrust goes into the intertank; the lower struts only steady the booster
    const [near, far] = [CORE + 0.02, BOOSTER_AXIS - BOOSTER_RADIUS];
    kit.box('foam', FOAM.trim, around((near + far) / 2, heading, 48.1), [0.8, 0.7, far - near + 0.1], heading);
    for (const side of [-1, 1]) kit.tube('paint', WHITE, around(near, heading + side * 20, 6.7), around(BOOSTER_AXIS - 0.6, heading + side * 14, 6.7), 0.1, 0.1, 12);
    kit.tube('paint', WHITE, around(near, heading - 14, 6.75), around(BOOSTER_AXIS - 0.6, heading + 14, 6.75), 0.08, 0.08, 12);
  }
  // Under the thermal blankets of NASA's model, which are not quite in the middle of the stage
  for (const [x, z] of [[2.01, 2.2], [2.01, -1.87], [-2.07, 2.2], [-2.07, -1.87]]) {
    kit.at([x, 0, -z], 0, () => addEngines(kit, [{ engine: 'rs-25', count: 1 }], ENGINE_EXIT));
  }
}
