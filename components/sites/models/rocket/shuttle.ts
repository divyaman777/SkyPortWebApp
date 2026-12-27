/**
 * The Space Shuttle's tank and boosters; the orbiter is NASA's own model.
 * Lengths of the oxygen tank (16.6 m), the intertank (6.9 m) and the hydrogen
 * tank (29.5 m) are those of NASA's External Tank fact sheet; their domes reach
 * into the intertank. Looks after KSC-08pd0665 to 0675 (STS-123 on pad 39A).
 */

import * as THREE from 'three';
import { SHUTTLE } from '@/lib/sites/rocket-shapes';
import { around, Kit } from './kit';
import { addFeedLine, FINISHES } from './parts';
import { bluntOgive, raised } from './noses';
import { addSolidBooster, BOOSTER_RADIUS } from './solid-booster';

const [FOAM, FOAM_SHADE, WHITE] = ['#b5611f', '#9c501a', FINISHES.white[1]];
const RADIUS = SHUTTLE.tank.diameter / 2;
const BASE = SHUTTLE.height - SHUTTLE.tank.length;
const LEVEL = { barrel: BASE + 2.95, intertank: 35.5, oxygenTank: 42.4 };
const SMOOTH = { segments: 120 };

const BOOSTER_AXIS = 6.36;
const BOOSTER = { cone: SHUTTLE.booster.length - 5.55, joints: [9.3, 17.4, 25.55, 33.65, 37.35] };

/** Space between the tank and the orbiter's belly, and the height of the orbiter's lowest point. */
const BELLY_GAP = 1.1;
const ORBITER_BASE = 3.4;

function addTank(kit: Kit): void {
  const dome = Array.from({ length: 10 }, (_, k) => {
    const angle = (k / 9) * (Math.PI / 2);
    return [RADIUS * Math.sin(angle), LEVEL.barrel - 2.95 * Math.cos(angle)] as const;
  });
  kit.revolve('foam', FOAM, [...dome, [RADIUS, LEVEL.intertank]], SMOOTH);
  // Stringers, but for the two thrust panels where the boosters push
  const isThrustPanel = (heading: number) => Math.abs((heading % 180) - 90) < 20;
  kit.ribs('foam', FOAM_SHADE, [RADIUS, RADIUS], LEVEL.intertank, LEVEL.oxygenTank - LEVEL.intertank, 108, 0.055, { isAt: heading => !isThrustPanel(heading) });
  for (const heading of [90, 270]) kit.revolve('foam', FOAM_SHADE, [[RADIUS + 0.03, LEVEL.intertank], [RADIUS + 0.03, LEVEL.oxygenTank]], { segments: 120, heading, span: 41 });
  for (const height of [LEVEL.intertank, LEVEL.oxygenTank]) {
    kit.revolve('foam', '#c98a45', [[RADIUS, height - 0.28], [RADIUS + 0.07, height - 0.18], [RADIUS + 0.07, height + 0.18], [RADIUS, height + 0.28]], SMOOTH);
  }
  const top = SHUTTLE.height - 0.55;
  kit.revolve('foam', FOAM, [[RADIUS, LEVEL.oxygenTank], [RADIUS, LEVEL.oxygenTank + 1.6]], SMOOTH);
  kit.revolve('foam', FOAM, raised(bluntOgive(RADIUS, top - LEVEL.oxygenTank - 1.6, 0.42, 26), LEVEL.oxygenTank + 1.6), SMOOTH);
  kit.revolve('metal', '#b9bbbc', [[0.42, top - 0.32], [0.3, top], [0.05, top + 0.12], [0.012, SHUTTLE.height]], { segments: 32 });
}

/** Pipes and struts on the side of the orbiter, which hangs to the south. */
function addPlumbing(kit: Kit): void {
  addFeedLine(kit, FINISHES.foam, 33, RADIUS, BASE + 4.6, LEVEL.oxygenTank - 2.2, 0.22);
  for (const [heading, radius] of [[24, 0.045], [27, 0.045], [-30, 0.05]]) {
    kit.tube('foam', FOAM_SHADE, around(RADIUS + 0.1, heading, BASE + 4), around(RADIUS + 0.1, heading, LEVEL.oxygenTank + 1.5), radius, radius, 8);
  }
  const hang = RADIUS + BELLY_GAP + 0.55;
  const bipod = LEVEL.intertank - 0.6;
  for (const side of [-1, 1]) {
    const heading = side * 14;
    kit.at(around(RADIUS - 0.05, heading, bipod), 0, () => kit.revolve('foam', FOAM, [[0.36, -0.36], [0.26, 0.1], [0.1, 0.3]], { segments: 20 }));
    kit.tube('metal', '#c9cbcb', around(RADIUS + 0.05, heading, bipod), [0, bipod - 0.7, hang], 0.09, 0.07);
    // Aft: two thrust struts and the beam between them, foam clad
    const foot = around(RADIUS + 0.02, side * 38, BASE + 6.2);
    const joint = [side * 2.45, BASE + 3, hang] as const;
    kit.tube('foam', FOAM, foot, [...joint], 0.2, 0.2, 14);
    kit.tube('foam', FOAM, around(RADIUS - 0.1, side * 46, BASE + 3.1), [...joint], 0.17, 0.17, 14);
    kit.box('foam', FOAM, [side * 1.55, BASE + 3, hang - 0.75], [0.9, 1.1, 0.6]);
  }
  kit.tube('foam', FOAM, [-2.45, BASE + 3, hang - 0.25], [2.45, BASE + 3, hang - 0.25], 0.2, 0.2, 14);
}

export function buildShuttleStack(): THREE.Group {
  const kit = new Kit();
  addTank(kit);
  addPlumbing(kit);
  for (const heading of [90, 270]) {
    const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading)).setPosition(...around(BOOSTER_AXIS, heading));
    kit.within(matrix, () => addSolidBooster(kit, { ...BOOSTER, isBanded: heading === 270, hasLines: false }));
    const [near, far] = [RADIUS - 0.05, BOOSTER_AXIS - BOOSTER_RADIUS + 0.05];
    kit.box('foam', FOAM, around((near + far) / 2, heading, 39), [0.7, 0.7, far - near + 0.1], heading);
    for (const [from, to] of [[-20, -12], [20, 12], [-15, 13]]) {
      kit.tube('paint', WHITE, around(near, heading + from, BASE + 3.3), around(BOOSTER_AXIS - 0.7, heading + to, BASE + 3.3), 0.1);
    }
  }
  return kit.build();
}

/** Nose up, belly to the tank. */
export function orbiterPose(orbiter: THREE.Object3D): { quaternion: THREE.Quaternion; position: THREE.Vector3 } {
  const [nose, back, span] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)];
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(nose, back, span));
  const trial = orbiter.clone(true);
  trial.position.set(0, 0, 0);
  trial.quaternion.copy(quaternion);
  const { min } = new THREE.Box3().setFromObject(trial);
  return { quaternion, position: new THREE.Vector3(0, ORBITER_BASE - min.y, RADIUS + BELLY_GAP - min.z) };
}
