/**
 * hanle.ts
 *
 * The two silver domes on the hill at Hanle: the Himalayan Chandra Telescope
 * and the smaller one that the GROWTH-India Telescope moved into. Widths were
 * measured on the map and in a satellite view, heights against them in photos.
 */

import type { Point } from '../assembly';
import type { Kit } from '../kit';
import { polygon, rectangle } from '../mounts';
import { BLACK, DARK_GREY, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, sheeted, WHITE } from '../surfaces';
import { addArc, addArch, addArchLadder, addRing, goredSkin, onRound } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth } from './optical';
import { addPartingShutters, addRoundDome, addShutter, centred, INTO_GROUND, type RoundDome } from './round-dome';

const DEGREE = Math.PI / 180;
const SILVER = { metalness: 0.78, roughness: 0.3, dirt: 0.25 } as const;

// ─── Himalayan Chandra Telescope ─────────────────────────────

const RUST = painted('#6d4636');
const CLADDING = sheeted('#e9ecec', { width: 1, height: 9, rib: 0.25, ribDepth: 0.55, seam: 0.012, roughness: 0.45, dirt: 0.3 });
/** Heights above the ground. */
const [BALCONY, DOME_FOOT] = [5.7, 8.4];
const CORNER = Math.PI / 8;
const TOWER = 5.9;

/** Three steps of ribbed sheet metal on the north side, each lower than the one behind it. */
function addSteppedAnnexe(kit: Kit): void {
  const [west, east] = [-2.4, 2.2];
  const block = (from: number, to: number) => rectangle(east - west, to - from, [(west + east) / 2, -(from + to) / 2]);
  kit.prism(CLADDING, block(11.5, 16.6), INTO_GROUND, 2.6, null);
  kit.prism(CLADDING, block(10.9, 12.5), INTO_GROUND, 4.1, GALVANISED);
  const roof = [[west - 0.15, 16.8], [east + 0.15, 16.8], [east + 0.15, 11.5], [west - 0.15, 11.5]] as const;
  kit.prism(DARK_GREY, roof.map(([x, y]) => [x, -y] as const).reverse(), 2.6, 2.75, GALVANISED);
  // The tall part rises towards the dome
  const [front, back, low, high] = [-11, -4.6, 6.7, 8];
  kit.quad(CLADDING, [east, INTO_GROUND, front], [west, INTO_GROUND, front], [west, low, front], [east, low, front]);
  kit.quad(CLADDING, [west, INTO_GROUND, front], [west, INTO_GROUND, back], [west, high, back], [west, low, front]);
  kit.quad(CLADDING, [east, INTO_GROUND, back], [east, INTO_GROUND, front], [east, low, front], [east, high, back]);
  kit.quad(GALVANISED, [east + 0.1, low, front - 0.1], [west - 0.1, low, front - 0.1], [west - 0.1, high, back], [east + 0.1, high, back]);
  kit.bar(DARK_GREY, [west, low, front - 0.08], [east, low, front - 0.08], 0.14).bar(DARK_GREY, [west, 4.1, -12.56], [east, 4.1, -12.56], 0.14);
  const toWest: Point = [-1, 0, 0];
  kit.door(WHITE, OFF_WHITE, [west, 0, -11.3], toWest, 0.95, 2.1);
  for (const y of [1.3, 4.2]) kit.window(OFF_WHITE, [west, y, -7.2], toWest, 0.75, 1.2, { panes: 2 });
  kit.door(WHITE, OFF_WHITE, [-0.9, 0, -16.6], [0, 0, -1], 0.85, 2);
  kit.window(OFF_WHITE, [0.2, 1.4, -16.6], [0, 0, -1], 1, 1);
}

/** Eight walls clad in ribbed sheets, with the balcony that runs round them. */
function addTower(kit: Kit): void {
  kit.prism(CLADDING, polygon(8, TOWER, CORNER), INTO_GROUND, BALCONY - 0.3, null);
  kit.prism(CLADDING, polygon(8, TOWER - 0.15, CORNER), BALCONY - 0.3, 7.6, null);
  kit.shell(CLADDING, [[TOWER - 0.55, 7], [TOWER - 0.35, 7.7], [TOWER - 0.35, 8.1]], { sides: 64 });
  addRing(kit, RUST, [TOWER - 1, TOWER - 0.15], [8.05, DOME_FOOT - 0.05], 64);
  // The annexe interrupts the balcony in the north
  const edge = (radius: number) => Array.from({ length: 8 }, (_, k) => onRound(radius, 22.5 + k * 45).at);
  const [inner, outer] = [edge(TOWER - 0.2), edge(TOWER + 1)];
  for (let k = 0; k < 7; k++) {
    const corners = [inner[k], inner[k + 1], outer[k + 1], outer[k]].map(([x, , z]) => [x, z] as const);
    kit.prism(RUST, corners, BALCONY - 0.32, BALCONY, GALVANISED).underside(RUST, corners, BALCONY - 0.32);
    kit.bar(RUST, [inner[k][0], BALCONY - 1.2, inner[k][2]], [outer[k][0] * 0.97, BALCONY - 0.3, outer[k][2] * 0.97], 0.09);
  }
  kit.railing(RUST, outer.map(([x, , z]) => [x * 0.985, BALCONY, z * 0.985] as const), { spacing: 1.3 });
  const wall = TOWER * Math.cos(CORNER);
  for (const bearing of [-45, 90, 135, 180, 225]) {
    const { at: [x, , z], out } = onRound(wall, bearing);
    for (const y of [1.2, 4.6]) kit.window(OFF_WHITE, [x, y, z], out, 0.9, 0.9, { pane: BLACK });
  }
}

/** Hoops on a ladder that climbs over the dome beside the shutter. */
function addHoops(kit: Kit, x: number, radius: number, [from, to]: readonly [number, number]): void {
  const at = (degrees: number, reach: number, side: number): Point => [x + side, Math.sin(degrees * DEGREE) * reach, -Math.cos(degrees * DEGREE) * reach];
  const hoops = Array.from({ length: 14 }, (_, k) => from + ((to - from) * k) / 13);
  hoops.forEach(d => kit.chain(DARK_GREY, [at(d, radius, -0.4), at(d, radius + 0.6, -0.36), at(d, radius + 0.85, 0), at(d, radius + 0.6, 0.36), at(d, radius, 0.4)], 0.05));
  for (const [reach, side] of [[0.6, -0.36], [0.85, 0], [0.6, 0.36]] as const) kit.chain(DARK_GREY, hoops.map(d => at(d, radius + reach, side)), 0.045);
}

export function hct(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.5;
  const skin = goredSkin('#d3d8da', radius, 36, { height: 1.4, seam: 0.03, ...SILVER });
  const dome: RoundDome = { radius, middle, foot: middle, slit: { width: 3.2, from: 0, to: 104 }, skin };
  addRoundDome(parts, dome);
  addPartingShutters(parts, dome, sheeted('#cdd3d6', { width: 1.95, height: 2, seam: 0.035, ...SILVER }), { lift: 0.5, angles: [-17, 106] });
  turning.shell(skin, [[radius + 0.02, DOME_FOOT], [radius, middle]], { sides: 72 });
  turning.shell(LIGHT_GREY, [[radius + 0.18, DOME_FOOT - 0.1], [radius + 0.18, DOME_FOOT + 0.35], [radius, DOME_FOOT + 0.4]], { sides: 72 });
  opened.shell(BLACK, [[radius - 0.45, DOME_FOOT], [radius - 0.45, middle]], { sides: 48, isInside: true });
  centred(turning, middle, kit => {
    // Rails on which the two halves of the shutter part, below and behind them
    const reach = Math.cos(17 * DEGREE) * radius;
    kit.box(DARK_GREY, [0, -Math.sin(17 * DEGREE) * radius - 0.2, -reach - 0.25], [9, 0.3, 0.7]);
    kit.box(DARK_GREY, [0, radius * Math.sin(108 * DEGREE) + 0.25, -radius * Math.cos(108 * DEGREE)], [8.2, 0.25, 0.3]);
    addArchLadder(kit, DARK_GREY, -4.25, Math.sqrt(radius ** 2 - 4.25 ** 2), [2, 108]);
    addHoops(kit, -4.25, Math.sqrt(radius ** 2 - 4.25 ** 2), [2, 108]);
    for (const bearing of [70, 150, 205]) {
      const { at, out } = onRound(radius + 0.04, bearing, -0.3);
      kit.window(LIGHT_GREY, at, out, 0.75, 0.75, { pane: BLACK });
    }
  });
  for (const [kit, isOpen] of [[shut, false], [opened, true]] as const) {
    const offset = isOpen ? 1.9 : 0;
    centred(kit, middle, () => {
      for (const side of [-1, 1]) addArch(kit, LIGHT_GREY, { x: side * (offset + 0.08), width: 0.1, inner: radius - 0.2, outer: radius + 0.56, angles: [-17, 106] });
    });
  }
  addTower(fixed);
  addSteppedAnnexe(fixed);
  addFloor(fixed, radius - 0.3, DOME_FOOT - 0.2);
  const blue = painted('#33619b');
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 3.5, secondary: 0.6, top: 3.2, axle: 1, steel: painted('#dfe3e4'), middle: blue, cell: blue },
    { floor: DOME_FOOT - 0.2, axis: middle + 0.2, arm: 1.6, track: 1.5, steel: blue, arms: blue }));
}

// ─── GROWTH-India Telescope ──────────────────────────────────

/** A hut with a rounded roof against the foot of the tower, towards the north-east. */
function addRoundedHut(kit: Kit, tower: number): void {
  const wall = sheeted('#d9dedf', { width: 0.9, height: 4, rib: 0.18, ribDepth: 0.5, metalness: 0.55, roughness: 0.4, dirt: 0.35 });
  const roof = sheeted('#dfe4e6', { width: 0.9, height: 4, rib: 0.22, ribDepth: 0.55, metalness: 0.5, roughness: 0.38, dirt: 0.2 });
  const [half, eaves, crest, end] = [1.35, 2.1, 0.62, -tower - 3.8];
  kit.at([0, 0, 0], -40 * DEGREE, () => {
    kit.prism(wall, rectangle(half * 2, tower + 2.4, [0, end + (tower + 2.4) / 2]), INTO_GROUND, eaves, null);
    const arch = (u: number): readonly [number, number] => {
      const x = (half + 0.14) * (1 - 2 * u);
      return [x, eaves + crest * (1 - (x / (half + 0.14)) ** 2)];
    };
    const [near, far] = [-tower * 0.6, end - 0.2];
    kit.sheet(roof, (u, v) => { const [x, y] = arch(u); return [x, y, near + (far - near) * (1 - v)]; }, 10, 1, (u, v) => [v * (near - far), u * 3]);
    for (let k = 0; k < 10; k++) {
      const [[x0, y0], [x1, y1]] = [arch(k / 10), arch((k + 1) / 10)];
      kit.facet(wall, [0, eaves, end], [Math.max(-half, Math.min(half, x1)), y1, end], [Math.max(-half, Math.min(half, x0)), y0, end]);
      kit.bar(DARK_GREY, [x0, y0, far], [x1, y1, far], 0.06, 0.06, { isOpen: true });
    }
    kit.door(BLACK, LIGHT_GREY, [0.2, 0, end], [0, 0, -1], 1, 1.9);
    for (const side of [-1, 1]) kit.window(DARK_GREY, [side * half, 1.15, end + 0.95], [side, 0, 0], 1.15, 0.75, { panes: 3 });
  });
}

export function growthIndia(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.42;
  const foot = middle - 1.25;
  const skin = goredSkin('#d5dadc', radius, 28, { height: 0.62, seam: 0.018, ...SILVER });
  const plain = sheeted('#d9dddf', { width: 1.6, height: 1.6, seam: 0.02, ...SILVER });
  const ribbed = sheeted('#d9dedf', { width: 60, height: 9, rib: 0.25, ribDepth: 0.6, metalness: 0.55, roughness: 0.38, dirt: 0.3 });
  const dome: RoundDome = { radius, middle, foot: middle, slit: { width: 1.3, from: 0, to: 100 }, skin };
  addRoundDome(parts, dome);
  addShutter(parts, dome, plain, { lift: 0.4 });
  turning.shell(plain, [[radius + 0.03, foot], [radius + 0.01, middle]], { sides: 64 });
  parts.opened.shell(BLACK, [[radius - 0.3, foot], [radius - 0.3, middle]], { sides: 40, isInside: true });
  centred(turning, middle, kit => {
    // The shutter hangs between a box below and another one behind the top
    kit.box(plain, [0, -0.2, -radius - 0.12], [2.1, 0.42, 0.75]);
    addArc(kit, plain, [radius - 0.1, radius + 0.06], [-1.25, -1.1], [0, 360]);
    const [y, z] = [Math.sin(103 * DEGREE) * (radius + 0.24), -Math.cos(103 * DEGREE) * (radius + 0.24)];
    kit.box(plain, [0, y, z], [2, 0.42, 0.42]);
  });
  fixed.shell(ribbed, [[radius - 0.03, INTO_GROUND], [radius - 0.03, foot]], { sides: 72 });
  addFloor(fixed, radius - 0.1, foot - 0.1);
  addRoundedHut(fixed, radius);
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 1.9, secondary: 0.28, top: 1.45, axle: 0.42, steel: DARK_GREY, middle: painted('#dfe3e4'), cell: BLACK },
    { floor: foot - 0.1, axis: middle + 0.1, arm: 0.56, track: 0.5, steel: DARK_GREY, arms: DARK_GREY }));
}
