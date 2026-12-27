/**
 * bta.ts
 *
 * The six-metre telescope BTA in the Caucasus. The width of the building is
 * that of its outline on the map; heights and openings were measured against
 * it in a photo taken from half a kilometre away with a known focal length.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import type { Kit } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, GLASS, LIGHT_GREY, matt, painted, sheeted, WHITE } from '../surfaces';
import { addArc, addArch, addArchLadder, addProfile, addRing, addWindowBand, goredSkin, onRound, roundedRectangle, type Slit } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth } from './optical';
import { addRoundDome, addShutter, centred, DOOR, INTO_GROUND, type RoundDome } from './round-dome';

const DEGREE = Math.PI / 180;
const GORES = 22;
/** Heights above the ground. */
const [LEDGE_LOW, LEDGE_HIGH, FOOT] = [10.6, 11.9, 13.2];
const FLOOR = 4.5;

const ALUMINIUM = { metalness: 0.62, roughness: 0.4 } as const;
const PLAIN = sheeted('#c9cdce', { width: 3.4, height: 3.4, ...ALUMINIUM, dirt: 0.45 });
const FRAME = painted('#d3d6d5');
const RUST = painted('#5b3029');

/** The strips that cover the joints between two gores, but for those that the shutter runs over. */
function addGoreStrips(kit: Kit, { radius, slit }: RoundDome, foot: number): void {
  const strip = painted('#aeb0ab');
  for (let k = 2; k < GORES - 1; k++) {
    const bearing = (k / GORES) * 360;
    const { out } = onRound(1, bearing);
    // Where the strip meets the rail beside the slit; the one between the rails goes on to the top
    const top = k === GORES / 2 ? 80 * DEGREE : Math.acos(Math.min(1, (slit.width / 2 + 1.7) / (radius * Math.max(1e-3, Math.abs(out[0])))));
    kit.sheet(strip, (u, v) => {
      const [r, angle, shift] = [radius + 0.05, top * v, (u - 0.5) * 0.3];
      return [out[0] * Math.cos(angle) * r + out[2] * shift, Math.sin(angle) * r, out[2] * Math.cos(angle) * r - out[0] * shift];
    }, 1, 14);
    kit.at([0, 0, 0], -bearing * DEGREE, () => kit.box(strip, [0, foot / 2, -radius - 0.02], [0.3, -foot, 0.1]));
  }
}

/** The box at the upper end of the shutter, which slopes down behind it. */
function addShutterEnd(kit: Kit, radius: number, half: number): void {
  const at = (degrees: number, r: number) => [-Math.cos(degrees * DEGREE) * r, Math.sin(degrees * DEGREE) * r] as const;
  addProfile(kit, PLAIN, [at(92, radius - 0.3), at(92, radius + 1.9), at(102, radius + 1.9), at(114, radius + 0.3), at(102, radius - 0.5)], [-half, half]);
}

/** The entrance: a tube of sheet metal with rounded corners that sticks out to the north, glazed inside its mouth. */
function addPorch(kit: Kit, drum: number): void {
  const [half, height, length] = [3.7, 4.9, 7.2];
  const outer = roundedRectangle([-half, half], [-3, height], 1.7);
  const inner = roundedRectangle([-half + 0.22, half - 0.22], [-3, height - 0.22], 1.5);
  const mouth = drum + length;
  // Lying on its back, a prism grows towards the north instead of upwards
  kit.at([-1.2, 0, 0], 0, () => kit.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2), () => {
    kit.prism(PLAIN, outer, drum - 1.5, mouth, null);
    kit.prism(LIGHT_GREY, [...inner].reverse(), mouth - 2, mouth, null);
    kit.plate(GLASS, inner, mouth - 2);
    outer.forEach(([x, z], k) => {
      const next = (k + 1) % outer.length;
      kit.quad(FRAME, [x, mouth, z], [outer[next][0], mouth, outer[next][1]], [inner[next][0], mouth, inner[next][1]], [inner[k][0], mouth, inner[k][1]]);
    });
    for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) kit.bar(WHITE, [x, mouth - 1.95, 0], [x, mouth - 1.95, height - 0.3], 0.09);
    for (const y of [1.1, 2.2, 3.4]) kit.bar(WHITE, [-half + 0.3, mouth - 1.95, y], [half - 0.3, mouth - 1.95, y], 0.09);
  }));
  kit.box(CONCRETE, [-1.2, -2.9, -mouth - 1.2], [9, 6, 3.4]);
}

/** A tall window that stands out from the wall in a box of its own. */
function addBoxedWindow(kit: Kit, drum: number, bearing: number, low: number, high: number): void {
  const { at, out } = onRound(drum + 0.22, bearing, (low + high) / 2);
  kit.box(FRAME, at, [1.15, high - low, 0.5], Math.atan2(out[0], out[2]));
  const front: Point = [at[0] + out[0] * 0.26, at[1], at[2] + out[2] * 0.26];
  kit.window(FRAME, front, out, 0.75, high - low - 0.4, { bars: 1 });
}

function addDrum(kit: Kit, drum: number): void {
  const wall = sheeted('#d0d3d3', { width: (2 * Math.PI * drum) / 40, height: 1.78, seam: 0.05, ...ALUMINIUM, dirt: 0.5 });
  kit.shell(wall, [[drum, INTO_GROUND], [drum, LEDGE_LOW]], { sides: 80 });
  addRing(kit, PLAIN, [drum - 0.5, drum + 0.35], [LEDGE_LOW, LEDGE_HIGH], 80);
  kit.shell(wall, [[drum - 0.4, LEDGE_HIGH], [drum - 0.4, FOOT + 0.2]], { sides: 80 });
  kit.shell(LIGHT_GREY, [[drum - 0.7, FLOOR], [drum - 0.7, FOOT]], { sides: 64, isInside: true });
  for (let k = 0; k < 14; k++) {
    const { at, out } = onRound(drum - 0.4, 12 + (k * 360) / 14, LEDGE_HIGH + 0.75);
    kit.box(LIGHT_GREY, [at[0] + out[0] * 0.2, at[1], at[2] + out[2] * 0.2], [1.1, 0.5, 0.5], Math.atan2(out[0], out[2]));
  }
  const panes = [GLASS, GLASS, BLACK, GLASS, painted('#8d9a9f'), BLACK];
  for (const bearings of [[70, 125], [24.5, 50], [147, 163], [-75, -58]] as const) addWindowBand(kit, FRAME, panes, drum, bearings, [6.3, 7.4]);
  addWindowBand(kit, FRAME, [BLACK, DARK_GREY], drum, [-51, -30], [0.5, 1.7]);
  for (const bearing of [14, 2, -11, -22]) addBoxedWindow(kit, drum, bearing, 5.9, 9.4);
  for (const bearing of [-14, -25]) addBoxedWindow(kit, drum, bearing, 0.6, 3.6);
  for (const bearing of [122, 141, 151, 162]) {
    const { at, out } = onRound(drum, bearing, 2.8);
    kit.window(FRAME, at, out, 0.8, 2.8, { bars: 3 });
  }
  for (const [bearing, y] of [[54.5, 3.1], [64.5, 3.1], [177, 8.5], [177, 5.5]] as const) {
    const { at, out } = onRound(drum, bearing, y);
    kit.window(FRAME, at, out, y === 3.1 ? 3.2 : 1.4, 1.1, { panes: y === 3.1 ? 3 : 2 });
  }
}

/** The gate for the mirror in its projecting frame, and two side doors. */
function addGates(kit: Kit, drum: number): void {
  kit.at([0, 0, 0], -97.5 * DEGREE, () => {
    const face = -drum - 1.1;
    for (const x of [-4.1, 4.1]) kit.box(PLAIN, [x, 0, face + 0.6], [0.7, 8.4, 2.4]);
    kit.box(PLAIN, [0, 4.35, face + 0.6], [9.2, 0.5, 2.6]);
    for (const x of [-1.9, 1.9]) {
      kit.box(painted('#a5a59d'), [x, 1.95, -drum - 0.15], [3.7, 4.3, 0.3]);
      for (const pane of [-1.1, 0, 1.1]) kit.window(DARK_GREY, [x + pane, 3.3, -drum - 0.32], [0, 0, -1], 0.9, 0.8);
    }
  });
  kit.at([0, 0, 0], -63.5 * DEGREE, () => kit.box(DOOR, [0, 1.1, -drum - 0.4], [1.5, 3, 1.2]));
  kit.at([0, 0, 0], -185 * DEGREE, () => {
    kit.box(PLAIN, [0, 1.4, -drum - 1], [2.6, 5, 2.6]);
    kit.door(DOOR, FRAME, [0, 0, -drum - 2.32], [0, 0, -1], 1.2, 2.2);
  });
}

export function bta(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror, slit: width = 11 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 1.9;
  const drum = radius - 0.5;
  const slit: Slit = { width, from: 4, to: 98 };
  const skin = goredSkin('#c3c8c9', radius, GORES, { height: 1.55, seam: 0.05, ...ALUMINIUM, dirt: 0.55 });
  const firstSeam = -Math.PI / 2;
  const dome: RoundDome = { radius, middle, foot: middle, slit, skin, firstSeam };
  addRoundDome(parts, dome);
  turning.shell(skin, [[radius, FOOT], [radius, middle]], { sides: GORES * 4, start: firstSeam });
  opened.shell(matt('#8f9497'), [[radius - 0.45, FOOT], [radius - 0.45, middle]], { sides: 72, isInside: true });
  addRing(turning, LIGHT_GREY, [radius - 1.2, radius], [FOOT - 0.12, FOOT], 88);

  // One long shutter that runs back over the top on two rails, and a fixed apron below it
  const cover: RoundDome = { ...dome, slit: { ...slit, width: width + 1.6 } };
  addShutter(parts, cover, PLAIN, { lift: 1.5, segments: 9 });
  centred(turning, middle, kit => {
    addGoreStrips(kit, dome, FOOT - middle);
    addArc(kit, PLAIN, [radius - 0.4, radius + 1.7], [FOOT - middle + 1, radius * Math.sin(3 * DEGREE)], [-16.5, 16.5]);
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 1.35);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, DARK_GREY, { x, width: 0.55, inner: r - 0.1, outer: r + 0.42, angles: [-4, 180] });
      addArch(kit, PLAIN, { x: x + side * 0.45, width: 0.35, inner: r - 0.3, outer: r + 0.62, angles: [-4, 180] });
      kit.box(DARK_GREY, [x, (FOOT - middle) / 2, r], [0.55, middle - FOOT, 0.9]);
      addArchLadder(kit, GALVANISED, side * (width / 2 + 2.4), Math.sqrt(radius ** 2 - (width / 2 + 2.4) ** 2), [6, 178]);
    }
    for (let k = 0; k < GORES; k += 3) {
      const { at, out } = onRound(radius, ((k + 2.5) * 360) / GORES, -0.4);
      if (Math.abs(at[0]) > width / 2 + 3) kit.louvres(LIGHT_GREY, BLACK, at, out, 1.1, 1.1, 4);
    }
  });
  centred(shut, middle, kit => addShutterEnd(kit, radius, width / 2 + 1));
  centred(opened, middle, kit => {
    for (const side of [-1, 1]) addArch(kit, RUST, { x: side * (width / 2 + 0.3), width: 0.6, inner: radius - 2.4, outer: radius - 0.3, angles: [4, 100] });
  });

  addDrum(fixed, drum);
  addGates(fixed, drum);
  addPorch(fixed, drum);
  addFloor(fixed, drum - 0.7, FLOOR);
  const [white, black] = [painted('#e9ebea'), painted('#26292b')];
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 24, secondary: 1.5, top: 25.2, axle: 4.4, frame: 4, frameHeight: 2.6, steel: white, middle: white, cell: painted('#4a78a8') },
    { floor: FLOOR, axis: middle - 5, arm: 5, track: 6, platform: 3.5, steel: white, arms: black }));
}
