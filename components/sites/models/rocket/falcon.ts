/**
 * Falcon 9 and Falcon Heavy. Sizes from SpaceX's Falcon user's guide; legs,
 * grid fins, soot and lettering after NASA's photographs of Crew-4 on Launch
 * Complex 39A (KSC-20220419-PH-SPX02_0002 and _0004).
 */

import * as THREE from 'three';
import { addEngines } from './engines';
import { around, spread, type Kit } from './kit';
import { FLAGS, spacexLetter, text } from './logos';
import type { Markings } from './markings';
import { bluntOgive, raised } from './noses';
import { addCover, addDuct, addGridFin, addHeatShield, addJoint, addStrut, FINISHES, type Finish } from './parts';
import { addBody, addFairing, radiusAt, type Bench } from './stack';

const RADIUS = 1.83;
const STAGE_TOP = 41.2;
const SKIRT_TOP = 2.7;
const INK = '#22305a';
const CARBON = FINISHES.carbon;
const TITANIUM = '#4d4a47';
const SPACEX = { base: 12.6, letter: [1.9, 1.65] as const, pitch: 3.55 };

/** Block 5 boosters fly again unwashed. */
const FLOWN: Finish = ['flown', '#fff6ea'];

/** A folded leg: a wide foot at the bottom, narrowing to the tip, with the housing of its telescopic strut on top. */
function addLeg(kit: Kit, heading: number): void {
  const row = (height: number, halfWidth: number, depth: number) => ({ height, body: RADIUS, halfWidth, depth });
  addCover(kit, CARBON, heading, [row(1.25, 0.86, 0.3), row(1.9, 0.98, 0.42), row(3.4, 0.94, 0.44), row(7.4, 0.56, 0.36), row(10.1, 0.27, 0.26), row(11, 0.16, 0.06)], 0.24);
  addCover(kit, CARBON, heading, [row(4.4, 0.2, 0.36), row(5, 0.24, 0.56), row(9.9, 0.2, 0.48), row(10.9, 0.12, 0.2)], 0.45);
  for (const side of [-1, 1]) {
    kit.box('metal', '#8a8d90', around(RADIUS + 0.2, heading + side * 24, 1.5), [0.16, 0.5, 0.3], heading + side * 24);
    kit.box('metal', '#8a8d90', around(RADIUS + 0.06, heading + side * 9.5, 10.6), [0.1, 0.35, 0.16], heading + side * 9.5);
  }
}

/** What every flown first stage has on its sides. */
function addFirstStageFittings(kit: Kit, marks: Markings, finBase: number): void {
  for (const heading of spread(4, 45)) addLeg(kit, heading);
  for (const heading of spread(4)) {
    addGridFin(kit, heading, RADIUS, finBase, { width: 1.3, height: 2.05, depth: 0.17, cells: 6, hex: TITANIUM, isPeaked: true });
  }
  for (const heading of [90, 270]) addDuct(kit, ['paint', '#57534f'], heading, RADIUS, SKIRT_TOP + 0.2, STAGE_TOP - 1.6, 0.42, 0.15);
  addDuct(kit, ['paint', '#57534f'], 132, RADIUS, 11.6, STAGE_TOP - 1, 0.16, 0.09);
  // Nitrogen thrusters that turn the stage around
  for (const heading of [58, 238]) addCover(kit, CARBON, heading, [[0, 0.02], [0.25, 0.2], [0.95, 0.2], [1.2, 0.02]].map(([up, depth]) => ({ height: finBase + 2.6 + up, body: RADIUS, halfWidth: 0.34, depth })), 0.3);
  [...'SPACEX'].forEach((letter, k) => {
    for (const heading of [0, 180]) marks.place(`spacex-${letter}`, spacexLetter(letter, INK), SPACEX.letter, { radius: RADIUS, heading, base: SPACEX.base + (5 - k) * SPACEX.pitch });
  });
  for (const heading of [0, 180]) marks.place('flag', FLAGS.us, [1.9, 1.02], { radius: RADIUS, heading, base: 35.2 });
}

/** One of Falcon Heavy's side boosters: a first stage with a nose cone instead of an upper stage. */
function addSideBooster(bench: Bench, heading: number): void {
  const { kit, marks, shape } = bench;
  const { length, nozzle, engines } = shape.boosters!;
  const place = new THREE.Matrix4().makeTranslation(...around(RADIUS * 2 + 0.36, heading, 0));
  const parts = () => {
    kit.revolve('paint', '#1a1b1d', [[RADIUS, nozzle], [RADIUS, SKIRT_TOP]], { segments: 80 });
    kit.revolve(...FLOWN, [[RADIUS, SKIRT_TOP], [RADIUS, STAGE_TOP - 2]], { segments: 80 });
    const cone = length - STAGE_TOP + 2;
    kit.revolve('paint', FINISHES.white[1], raised(bluntOgive(RADIUS, cone, 0.62), STAGE_TOP - 2), { segments: 80 });
    addJoint(kit, RADIUS, SKIRT_TOP, '#3a3a3a');
    addJoint(kit, RADIUS, STAGE_TOP - 2, '#6f6a65');
    addHeatShield(kit, RADIUS, nozzle, []);
    addEngines(kit, engines, 0);
    addFirstStageFittings(kit, marks, STAGE_TOP - 4.4);
  };
  kit.within(place, () => marks.within(place, parts));
  // Struts at the engine section and at the top keep the three cores apart
  for (const [level, lean] of [[2, 0], [STAGE_TOP - 1.4, 0.7]]) {
    for (const side of [-1, 1]) addStrut(kit, '#d9dada', around(RADIUS * 0.96, heading + side * 22, level + lean), around(RADIUS * 1.42, heading + side * 14, level), 0.09);
  }
}

export function buildFalcon(bench: Bench): void {
  const { kit, marks, shape, levels } = bench;
  const [skirt, , interstage, second] = levels;
  addBody(bench, { 1: FLOWN });
  addFairing(bench);
  addFirstStageFittings(kit, marks, interstage.base - 0.75);
  // Interstage: covers over the pushers that part the stages, and the pale ring at their feet
  kit.revolve('carbon', '#3c3d40', [[RADIUS + 0.004, interstage.top - 1.75], [RADIUS + 0.004, interstage.top - 1.4]], { segments: 80 });
  for (const heading of spread(3, 30)) {
    addCover(kit, CARBON, heading, [[0, 0.02], [0.5, 0.17], [1, 0.17], [1.5, 0.02]].map(([up, depth]) => ({ height: interstage.top - 1.35 + up, body: RADIUS, halfWidth: 0.22, depth })), 0.4);
  }
  addDuct(kit, FINISHES.white, 90, RADIUS, second.base + 0.3, second.top - 0.4, 0.3, 0.12);
  for (const heading of [0, 180]) {
    marks.place('name', text(shape.boosters ? 'FALCON HEAVY' : 'FALCON 9', INK), [2.1, 0.42], { radius: RADIUS, heading, base: 36.7 });
  }
  if (shape.boosters) for (const heading of [90, 270]) addSideBooster(bench, heading);
  // The skirt's edge guards the hinges of the legs
  addJoint(kit, radiusAt(levels, skirt.top - 0.05, RADIUS), skirt.top - 0.5, '#2c2d2f');
}
