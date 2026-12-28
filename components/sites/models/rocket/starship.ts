/**
 * Starship and Super Heavy, Block 3. Lengths from rocket-shapes.ts; the open
 * strut ring, the three fixed grid fins in a T, the ribbed ring between the
 * tanks and the two chines after NASA's photographs of Booster 24 at Kennedy,
 * December 2026 (NHQ20261217_admin_0006, KSC-20261212-PH-SPX_0006).
 */

import * as THREE from 'three';
import { addEngines } from './engines';
import { around, spread, type Kit, type Profile } from './kit';
import { bluntOgive, raised } from './noses';
import { addCover, addHeatShield, finGeometry, FINISHES, type FinShape } from './parts';
import type { Bench } from './stack';
import { STEEL_RING } from './surfaces';

const RADIUS = 4.5;
const STEEL = FINISHES.steel;
const TILES = ['tiles', '#17181a'] as const;
/** Side of the ship that meets the air. The booster's middle grid fin is on the same side (SpaceX's photos of flights 12 to 16). */
const WINDWARD = 90;
const SKIN = { segments: 96 };

const FIN = { length: 4.2, width: 3.6, depth: 0.55, cells: 11, headings: [0, WINDWARD, 180], height: 63 };

/** A lattice that always stands straight out, on a tapering arm. */
function addFixedGridFin(kit: Kit, heading: number): void {
  const grey = '#8d8f91';
  kit.at(around(RADIUS, heading, FIN.height), heading, () => {
    const [root, tip] = [1.15, 1.15 + FIN.length - 1];
    const half = FIN.width / 2;
    const wall = 0.035;
    for (let k = 0; k <= FIN.cells; k++) {
      const x = -half + (FIN.width * k) / FIN.cells;
      kit.box('metal', grey, [x, 0, (root + tip) / 2], [wall, FIN.depth, tip - root]);
      const z = root + ((tip - root) * k) / FIN.cells;
      kit.box('metal', grey, [0, 0, z], [FIN.width, FIN.depth, wall]);
    }
    for (const z of [root, tip]) kit.box('metal', '#7b7d7f', [0, 0, z], [FIN.width + 0.1, FIN.depth * 1.06, 0.09]);
    for (const x of [-half, half]) kit.box('metal', '#7b7d7f', [x, 0, (root + tip) / 2], [0.09, FIN.depth * 1.06, tip - root]);
    // The arm: two beams that meet at the shaft
    for (const side of [-1, 1]) kit.tube('metal', '#7b7d7f', [side * 0.25, 0, 0], [side * half * 0.86, 0, root], 0.2, 0.15, 10);
    kit.add('steel', STEEL[1], new THREE.CylinderGeometry(0.52, 0.62, 0.5, 28).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, 0.12));
    kit.add('metal', '#5c5e60', new THREE.CylinderGeometry(0.34, 0.34, 0.5, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, 0.45));
  });
}

/** Sixteen pairs of struts, thinner at their ends, that let the ship's exhaust out. */
function addStrutRing(kit: Kit, base: number, top: number): void {
  const [PAIRS, THICK] = [16, 0.13];
  const step = 360 / PAIRS;
  for (let k = 0; k < PAIRS; k++) {
    for (const side of [-1, 1]) {
      const [a, b] = [around(RADIUS - 0.12, k * step + side * 1.6, base + 0.1), around(RADIUS - 0.2, (k + side * 0.5) * step - side * 1.4, top - 0.3)].map(p => new THREE.Vector3(...p));
      const direction = b.clone().sub(a);
      const length = direction.length();
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      kit.within(new THREE.Matrix4().compose(a, turn, new THREE.Vector3(1, 1, 1)), () => {
        kit.revolve('steel', STEEL[1], [[THICK * 0.45, 0], [THICK, 0.45], [THICK, length - 0.45], [THICK * 0.45, length]], { segments: 12 });
      });
    }
    kit.box('metal', '#6a6c6e', around(RADIUS + 0.02, k * step, base + 0.02), [0.5, 0.42, 0.16], k * step);
  }
  kit.revolve('steel', STEEL[1], [[RADIUS - 0.42, top - 0.34], [RADIUS, top - 0.34], [RADIUS, top], [RADIUS - 0.42, top], [RADIUS - 0.42, top - 0.34]], SKIN);
}

/** Super Heavy, standing on its engines. */
export function addBooster({ kit, shape }: Bench, top: number): void {
  const wallTop = top - 3.6;
  const [rib, ribs] = [45.5, STEEL_RING / 2];
  kit.revolve(...STEEL, [[RADIUS, shape.nozzle], [RADIUS, wallTop]], SKIN);
  kit.ribs('steel', STEEL[1], [RADIUS, RADIUS], rib - ribs / 2, ribs, 150, 0.035);
  kit.ribs('steel', STEEL[1], [RADIUS, RADIUS], wallTop - 1.3, 1.1, 150, 0.035);
  // The dome of the methane tank stands free inside the strut ring
  kit.revolve(...STEEL, raised(bluntOgive(RADIUS - 0.03, 3.1, 4.4, 10), wallTop), SKIN);
  addStrutRing(kit, wallTop, top);
  FIN.headings.forEach(heading => addFixedGridFin(kit, heading));
  for (const [heading, high] of [[340, 25], [95, 33]]) {
    const row = (height: number, share: number) => ({ height, body: RADIUS, halfWidth: 0.55 * share, depth: 0.5 * share });
    addCover(kit, STEEL, heading, [row(shape.nozzle + 0.5, 1), row(high - 4, 1), row(high, 0.12)], 0.3);
  }
  addHeatShield(kit, RADIUS, shape.nozzle, [], '#4a4744');
  addEngines(kit, shape.engines, 0);
}

/** One of the four flaps, and where its hinge is. */
export interface Flap {
  heading: number;
  /** Height of the lower end of the hinge above the ship's own lower end. */
  base: number;
  radius: number;
  shape: FinShape;
  /** How far the hinge leans in with the nose, rad. */
  lean: number;
  isForward: boolean;
}

const NOSE_LENGTH = 16.5;
/** The forward pair sits round towards the lee side, out of the hottest flow. */
export const flapsOf = (shipLength: number): Flap[] => [-1, 1].flatMap(side => [
  { heading: WINDWARD + side * 90, base: 0.6, radius: RADIUS, shape: { root: 11.6, tip: 6.2, span: 4.6, sweep: 4.4, thickness: 0.46 }, lean: 0, isForward: false },
  { heading: WINDWARD + side * 118, base: shipLength - NOSE_LENGTH + 3.1, radius: RADIUS - 0.35, shape: { root: 6.6, tip: 3, span: 3.1, sweep: 2.7, thickness: 0.36 }, lean: 0.2, isForward: true },
]);

/** Where the hinge of a flap lies on a ship that stands at the origin: the flap's own y runs up along it, x points outwards. */
export const flapPlace = ({ heading, base, radius, lean }: Flap): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading - 90)).setPosition(...around(radius - 0.05, heading, base)).multiply(new THREE.Matrix4().makeRotationZ(lean));

/** Which way the tiles look, in a flap's own axes: 1 or -1 along z. */
export const flapSide = ({ heading }: Flap): number => Math.sign(Math.sin(THREE.MathUtils.degToRad(heading - WINDWARD)));

/** A flap: bare steel behind, tiles in front. */
export function addFlap(kit: Kit, flap: Flap): void {
  const { shape } = flap;
  kit.add(...STEEL, finGeometry(shape));
  kit.add(...TILES, finGeometry({ ...shape, thickness: shape.thickness * 0.5 }), new THREE.Matrix4().makeTranslation(0.02, 0, flapSide(flap) * shape.thickness * 0.34));
}

/** The ship without its flaps. */
export function addShip({ kit, shape }: Bench, base: number): void {
  const noseBase = shape.height - shape.nose.length;
  const nose = raised(bluntOgive(RADIUS, shape.nose.length, shape.nose.tip ?? 1), noseBase);
  const outline: Profile = [[RADIUS, base], ...nose];
  kit.revolve(...STEEL, outline, SKIN);
  kit.revolve('blanket', '#2f2d2b', [[0, base + 1.4], [RADIUS - 0.06, base + 1.4], [RADIUS - 0.06, base]].reverse() as unknown as Profile, SKIN);
  kit.revolve(...TILES, outline.map(([r, y]) => [r + 0.045, y] as const), { ...SKIN, heading: WINDWARD, span: 184 });
  // The tiles end in a band of cloth
  for (const edge of [-93, 93]) kit.revolve('blanket', '#d8d6d0', [[RADIUS + 0.03, base], [RADIUS + 0.03, noseBase]], { segments: 96, heading: WINDWARD + edge, span: 3 });
  addEngines(kit, [{ engine: 'raptor-3', count: 3, radius: 0.95 }, { engine: 'raptor-vacuum', count: 3, radius: 2.9, start: 60 }], base + 0.35);
  for (const side of [-1, 1]) {
    addCover(kit, TILES, WINDWARD + side * 86, [[0.3, 0.75], [1.1, 1], [11.4, 1], [13.4, 0.2]].map(([up, share]) => ({ height: base + up, body: RADIUS, halfWidth: 0.62 * share, depth: 0.56 * share })), 0.45);
    const at = noseBase + 3.1;
    addCover(kit, STEEL, WINDWARD + side * 115, [[-0.4, 0.2], [0.4, 1], [5.9, 1], [7.4, 0.15]].map(([up, share]) => ({ height: at + up, body: RADIUS - 0.24 - Math.max(0, up) * 0.17, halfWidth: 0.48 * share, depth: 0.42 * share })), 0.45);
  }
  // The slot satellites leave through
  const lee = WINDWARD + 180;
  kit.revolve('metal', '#55585a', [[RADIUS + 0.012, noseBase - 2.6], [RADIUS + 0.012, noseBase - 1.35]], { segments: 96, heading: lee, span: 96 });
  kit.ribs('steel', STEEL[1], [RADIUS, RADIUS], base + 13.6, STEEL_RING / 2, 150, 0.03);
  for (const heading of spread(4, lee - 30).slice(0, 2)) addCover(kit, STEEL, heading, [[2, 0.2], [3, 1], [30, 1], [31, 0.2]].map(([up, share]) => ({ height: base + up, body: RADIUS, halfWidth: 0.22 * share, depth: 0.16 * share })), 0.3);
}

export function buildStarship(bench: Bench): void {
  const stagesMeet = bench.levels[1].top;
  addBooster(bench, stagesMeet);
  addShip(bench, stagesMeet);
  for (const flap of flapsOf(bench.shape.height - stagesMeet)) {
    bench.kit.within(new THREE.Matrix4().makeTranslation(0, stagesMeet, 0).multiply(flapPlace(flap)), () => addFlap(bench.kit, flap));
  }
}
