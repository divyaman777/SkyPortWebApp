/**
 * Saturn V as it stood ready for the Moon. Joints lie where the photographs of
 * the Apollo 11 rollout of 20 May 1969 show them (KSC-69P-397, KSC-69PC-249,
 * 624109main_1969-05-20-2_full), measured against the published diameters and
 * the height of 110.6 m; black and white fields, lettering and flags likewise.
 */

import * as THREE from 'three';
import { addEngines } from './engines';
import { around, revolve, spread, type Kit, type Profile } from './kit';
import { FLAGS, text } from './logos';
import { bluntOgive, raised, roundedCone } from './noses';
import { addDuct, addFin, addHeatShield, addJoint, FINISHES } from './parts';
import type { Bench } from './stack';

const [WHITE, BLACK] = [FINISHES.white[1], '#18191b'];
const WIDE = 5.03;
const SLIM = 3.3;
const SMOOTH = { segments: 120 };

/** Where one part ends and the next begins. */
const LEVEL = {
  thrust: 5.87, fuelTank: 11.7, intertank: 18.2, oxygenTank: 26.1, forwardSkirt: 38.5, secondStage: 42.06,
  secondAft: 47.6, secondHydrogen: 49.86, secondForward: 63.55, thirdStage: 66.9, thirdSkirt: 72.67, thirdTank: 74.85,
  thirdForward: 81.66, instruments: 84.76, adapter: 85.67, serviceModule: 94.2,
};

/** Each fin stands on the seam between a white field (towards higher headings) and a black one. */
const FINS = spread(4, 45);
const FIELD = 45;
const lettersAt = (fin: number) => fin + FIELD / 2;
const blackAt = (fin: number) => fin - FIELD / 2;

const isInBlackField = (heading: number) => (heading - 45 + 360) % 90 >= FIELD;

const ribbed = (kit: Kit, radius: number, from: number, to: number, count: number) =>
  kit.ribs('paint', WHITE, [radius, radius], from, to - from, count, 0.05);

/** Ribs in white and black fields by turns. */
function ribbedFields(kit: Kit, radius: number, from: number, to: number, count: number): void {
  kit.ribs('paint', WHITE, [radius, radius], from, to - from, count, 0.05, { isAt: heading => !isInBlackField(heading) });
  kit.ribs('paint', BLACK, [radius, radius], from, to - from, count, 0.05, { isAt: isInBlackField });
}

function addBlackFields(kit: Kit, radius: number, from: number, to: number): void {
  for (const fin of FINS) kit.add('paint', BLACK, revolve([[radius, from], [radius, to]], { segments: 120, heading: blackAt(fin), span: FIELD }));
}

/** Half a cone over an outer engine, white on one side of the fin and black on the other. */
function addEngineFairing(kit: Kit, fin: number): void {
  const shell: Profile = [[2.02, 0], [1.98, 0.9], [0.5, 6.9], [0.1, 7.4]];
  const lining = [...shell].reverse().map(([r, y]) => [Math.max(0.02, r - 0.06), y] as const);
  const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(fin)).setPosition(...around(4.52, fin, 4.3));
  for (const [side, hex] of [[1, WHITE], [-1, BLACK]] as const) {
    kit.add('riveted', hex, revolve(shell, { segments: 72, heading: side * 56, span: 112 }), place);
  }
  kit.add('paint', '#6e6a64', revolve(lining, { segments: 72, span: 224 }), place);
  addFin(kit, ['riveted', WHITE], fin, 6.1, 4.75, { root: 3.7, tip: 1.45, span: 2.75, sweep: 2.2, thickness: 0.26 });
}

function addFirstStage({ kit, marks, shape }: Bench): void {
  const { thrust, fuelTank, intertank, oxygenTank, forwardSkirt, secondStage } = LEVEL;
  ribbedFields(kit, WIDE - 0.03, thrust, fuelTank, 184);
  kit.revolve('paint', WHITE, [[WIDE, fuelTank], [WIDE, intertank]], SMOOTH);
  ribbed(kit, WIDE - 0.03, intertank, oxygenTank, 180);
  kit.revolve('paint', WHITE, [[WIDE, oxygenTank], [WIDE, forwardSkirt]], SMOOTH);
  ribbedFields(kit, WIDE - 0.03, forwardSkirt, secondStage, 184);
  addBlackFields(kit, WIDE + 0.008, fuelTank, intertank);
  for (const height of [fuelTank, intertank, oxygenTank, forwardSkirt, secondStage]) addJoint(kit, WIDE, height, WHITE, 120);
  addHeatShield(kit, WIDE, thrust, [], '#b9b4aa');
  addEngines(kit, shape.engines, 0);
  for (const fin of FINS) {
    addEngineFairing(kit, fin);
    [...'USA'].forEach((letter, k) => marks.place(`usa-${letter}`, text(letter, '#a8242a'), [1.35, 1.45], { radius: WIDE, heading: lettersAt(fin), base: 16.05 - k * 1.9 }));
    marks.place('flag', FLAGS.us, [3.4, 1.9], { radius: WIDE, heading: lettersAt(fin), base: 31.6 });
  }
  addDuct(kit, FINISHES.white, 28, WIDE, fuelTank + 0.4, forwardSkirt - 0.4, 0.5, 0.22);
  addDuct(kit, FINISHES.white, 208, WIDE, fuelTank + 0.4, forwardSkirt - 0.4, 0.5, 0.22);
}

function addSecondStage({ kit, marks }: Bench): void {
  const { secondStage, secondAft, secondHydrogen, secondForward, thirdStage } = LEVEL;
  // The ring between the stages, with the eight small motors that settled the propellants
  ribbedFields(kit, WIDE - 0.02, secondStage, secondAft, 216);
  kit.ribs('paint', BLACK, [WIDE - 0.02, WIDE - 0.02], secondAft, secondHydrogen - secondAft, 216, 0.05);
  kit.revolve('paint', WHITE, [[WIDE, secondHydrogen], [WIDE, secondForward]], SMOOTH);
  ribbed(kit, WIDE - 0.02, secondForward, thirdStage, 216);
  for (const height of [secondAft, secondHydrogen, secondForward, thirdStage]) addJoint(kit, WIDE, height, WHITE, 120);
  for (const heading of spread(8, 22.5)) {
    kit.at(around(WIDE + 0.24, heading, secondStage + 1.6), heading, () => kit.revolve('paint', WHITE, [[0, 0], [0.17, 0], [0.17, 2.3], [0.02, 3]], { segments: 16 }));
  }
  for (const heading of spread(6, 0)) addDuct(kit, FINISHES.white, heading, WIDE, secondHydrogen + 0.3, secondForward - 0.3, heading % 180 ? 0.26 : 0.62, 0.22);
  for (const fin of FINS) {
    [...'UNITED STATES'].forEach((letter, k) => {
      if (letter !== ' ') marks.place(`ii-${letter}`, text(letter, '#a8242a'), [0.6, 0.64], { radius: WIDE, heading: blackAt(fin), base: 61.8 - k * 0.87 });
    });
  }
}

function addThirdStage({ kit }: Bench): void {
  const { thirdStage, thirdSkirt, thirdTank, thirdForward, instruments, adapter } = LEVEL;
  const [low, middle, high] = [WIDE - 0.02, WIDE - 0.02 - (WIDE - SLIM) * 0.5, SLIM];
  const half = (thirdSkirt - thirdStage) / 2;
  // Black over a quarter of the lower half, on two sides
  const isBlack = (heading: number) => heading % 180 < 90;
  kit.ribs('paint', WHITE, [low, middle], thirdStage, half, 180, 0.04, { share: 0.4, isAt: heading => !isBlack(heading) });
  kit.ribs('paint', BLACK, [low, middle], thirdStage, half, 180, 0.04, { share: 0.4, isAt: isBlack });
  kit.ribs('paint', WHITE, [middle, high], thirdStage + half, half, 180, 0.04, { share: 0.4 });
  ribbed(kit, SLIM - 0.02, thirdSkirt, thirdTank, 108);
  kit.revolve('paint', WHITE, [[SLIM, thirdTank], [SLIM, thirdForward]], SMOOTH);
  ribbed(kit, SLIM - 0.02, thirdForward, instruments - 1.4, 108);
  kit.ribs('paint', BLACK, [SLIM - 0.02, SLIM - 0.02], instruments - 1.4, 1.4, 108, 0.05);
  kit.revolve('riveted', BLACK, [[SLIM, instruments], [SLIM, adapter]], SMOOTH);
  for (const height of [thirdSkirt, thirdTank, thirdForward, instruments, adapter]) addJoint(kit, SLIM, height, height === instruments ? BLACK : WHITE, 96);
  for (const heading of [60, 240]) {
    // Steering thrusters in their pods
    kit.at(around(SLIM + 0.2, heading, thirdSkirt + 0.35), heading, () => kit.revolve('paint', WHITE, [[0, 0], [0.42, 0], [0.46, 0.7], [0.3, 1.7], [0.02, 2.4]], { segments: 24 }));
  }
  addDuct(kit, FINISHES.white, 20, SLIM, thirdTank + 0.2, thirdForward - 0.2, 0.5, 0.18);
  addDuct(kit, FINISHES.white, 200, SLIM, thirdTank + 0.2, thirdForward - 0.2, 0.5, 0.18);
}

/** Lunar module adapter, service and command modules, and the escape tower. */
function addSpacecraft({ kit, marks, shape }: Bench): void {
  const { adapter, serviceModule } = LEVEL;
  const radius = 1.955;
  kit.revolve('paint', WHITE, [[SLIM, adapter], [radius, serviceModule]], SMOOTH);
  for (const heading of spread(4, 45)) {
    const [a, b] = [around(SLIM + 0.004, heading, adapter + 0.1), around(radius + 0.004, heading, serviceModule - 0.1)];
    kit.tube('paint', '#5c5f61', a, b, 0.014, 0.014, 6);
  }
  const [moduleTop, cover] = [serviceModule + 3.9, 3.45];
  kit.revolve('paint', '#d9dcdd', [[radius, serviceModule], [radius, moduleTop]], { segments: 96 });
  addJoint(kit, radius, serviceModule, '#c9cbcb', 96);
  addJoint(kit, radius, moduleTop, '#c9cbcb', 96);
  for (const heading of spread(6, 15)) kit.tube('paint', '#8c9092', around(radius + 0.004, heading, serviceModule + 0.1), around(radius + 0.004, heading, moduleTop - 0.1), 0.012, 0.012, 6);
  for (const heading of [50, 230]) kit.revolve('paint', '#e6e7e5', [[radius + 0.02, serviceModule + 0.5], [radius + 0.02, moduleTop - 1.1]], { segments: 96, heading, span: 78 });
  for (const heading of spread(4, 7)) {
    // Quads of thrusters
    const [x, y, z] = around(radius + 0.06, heading, moduleTop - 1);
    kit.box('metal', '#c6c8c8', [x, y, z], [0.5, 0.78, 0.09], heading);
    kit.at([x, y, z], heading, () => {
      for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        kit.within(new THREE.Matrix4().makeRotationZ(turn).setPosition(0, 0, 0.16), () => kit.revolve('bell', '#4c4845', [[0.09, 0.32], [0.03, 0.08]], { segments: 14 }));
      }
    });
  }
  marks.place('sm-flag', FLAGS.us, [1.2, 0.72], { radius, heading: 90, base: serviceModule + 1.2 });
  marks.place('sm-name', text('UNITED STATES', '#1b1c1e'), [2.4, 0.3], { radius: radius + 0.02, heading: 50, base: serviceModule + 2.4 });
  // White cover over the command module
  const cone: Profile = bluntOgive(radius, cover * 1.12, 0.4, 14).filter(([, height]) => height < cover - 0.2);
  kit.revolve('paint', WHITE, raised(cone, moduleTop), { segments: 96 });
  const neck = moduleTop + cover - 0.2;
  const tower = 3.05;
  kit.revolve('paint', WHITE, [[0.62, neck], [0, neck + 0.12]], { segments: 48 });
  for (const heading of spread(4, 45)) {
    const [foot, head] = [around(0.62, heading, neck - 0.15), around(0.42, heading, neck + tower)];
    kit.tube('paint', WHITE, foot, head, 0.045, 0.045, 8);
    for (let k = 0; k < 4; k++) {
      const [r0, r1] = [0.62 - 0.05 * k, 0.62 - 0.05 * (k + 1)];
      const step = tower / 4;
      kit.tube('paint', WHITE, around(r0, heading, neck + step * k), around(r1, heading + 90, neck + step * (k + 1)), 0.028, 0.028, 6);
      kit.tube('paint', WHITE, around(r1, heading, neck + step * (k + 1)), around(r1, heading + 90, neck + step * (k + 1)), 0.028, 0.028, 6);
    }
  }
  const motor = neck + tower;
  const top = shape.height;
  kit.revolve('paint', WHITE, [[0.46, motor - 0.35], [0.62, motor - 0.3], [0.33, motor + 0.55], [0.33, top - 1.1]], { segments: 40 });
  kit.revolve('paint', WHITE, raised(roundedCone(0.33, 1.1, 0.05), top - 1.1), { segments: 40 });
  for (const height of [motor + 0.55, motor + 1, top - 2, top - 1.1]) addJoint(kit, 0.33, height, WHITE, 40);
  for (const heading of spread(4, 0)) {
    const [x, y, z] = around(0.42, heading, motor + 0.42);
    kit.at([x, y, z], heading, () => kit.within(new THREE.Matrix4().makeRotationX(-2.5), () => kit.revolve('bell', '#4c4845', [[0.08, 0], [0.24, 0.62]], { segments: 20 })));
  }
}

export function buildSaturn(bench: Bench): void {
  addFirstStage(bench);
  addSecondStage(bench);
  addThirdStage(bench);
  addSpacecraft(bench);
}
