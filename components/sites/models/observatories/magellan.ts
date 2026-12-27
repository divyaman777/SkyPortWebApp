/**
 * magellan.ts
 *
 * The twin Magellan Telescopes, Baade and Clay: eight-sided silver domes on a
 * raised ring with sixteen walls, whose shutters part sideways, and the
 * building between them where the mirrors get their coating. Widths and
 * heights were measured in photos and a satellite view, against the published
 * distance of 60 m between the telescopes.
 */

import type { Point } from '../assembly';
import { mix, type Kit, type Outline } from '../kit';
import { rectangle } from '../mounts';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, matt, OFF_WHITE, painted, SAFETY_RED, sheeted, WHITE, type Surface } from '../surfaces';
import { addRing, bearingPolygon, onRound, onWall, OUTWARDS } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureParts, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth } from './optical';
import { DOOR, INTO_GROUND } from './round-dome';

const SILVER = sheeted('#d3dadf', { width: 1.14, height: 40, seam: 0.03, metalness: 0.62, roughness: 0.3, dirt: 0.25 });
const LINING = matt('#6f726f');
const PANELS = sheeted('#e6e8e6', { width: 1.39, height: 20, seam: 0.03, roughness: 0.5, dirt: 0.25 });
const STEEL = painted('#dfe2df');

// ─── The turning dome ────────────────────────────────────────

/** Heights: foot and eaves of the eight walls, and the flat top that the shutters lie on. */
const [FOOT, EAVES, FLAT] = [7.3, 13.05, 18.2];
/** Half the width of the square flat top, and of the opening for the telescope. */
const [TOP, OPENING] = [4.7, 3.6];
/** Section through a shutter from its back end over the top to its foot in front: [z, y]. */
const SHUTTER = {
  outer: [[5.3, 20.8], [-5.2, 20.8], [-12.5, 14.1], [-12.5, 7.8]],
  inner: [[5.3, 19.1], [-4.8, 19.1], [-11.3, 13.6], [-11.3, 7.8]],
} as const;
const SHUTTER_WIDTH = 5.25;
const PARTED = 3.72;

/** Slats that lie on the slope of a side roof. */
function addRoofLouvre(kit: Kit, x: number, onSlope: (share: number, lift: number) => readonly [y: number, z: number]): void {
  const half = 1.4;
  const slat = (share: number, width: number) => {
    const [y, z] = onSlope(share, 0.06);
    kit.bar(GALVANISED, [x - half, y, z], [x + half, y, z], 0.08, width, { isOpen: true });
  };
  const [low, high] = [0.42, 0.78];
  for (let k = 0; k <= 9; k++) slat(low + ((high - low) * k) / 9, k % 9 ? 0.09 : 0.16);
  for (const side of [-half, half]) {
    const [[y0, z0], [y1, z1]] = [onSlope(low, 0.08), onSlope(high, 0.08)];
    kit.bar(LIGHT_GREY, [x + side, y0, z0], [x + side, y1, z1], 0.12, 0.16);
  }
}

/** Walls and roofs, with a lining that shows once the shutters part. */
function addOctagon({ turning, opened }: EnclosureParts, apothem: number): void {
  const half = apothem * Math.tan(Math.PI / 8);
  const panel = (a: Point, b: Point, c: Point, d: Point) => { turning.quad(SILVER, a, b, c, d); opened.quad(LINING, b, a, d, c); };
  const onSlope = (share: number, lift: number) => [EAVES + (FLAT - EAVES) * share + lift, -apothem + (apothem - TOP) * share - lift] as const;
  const wall = (west: number, east: number) => panel([east, FOOT, -apothem], [west, FOOT, -apothem], [west, EAVES, -apothem], [east, EAVES, -apothem]);
  // The floor of the dome is only a rim: the telescope stands on the ground
  const inner = 9.8 * Math.tan(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    onWall(turning, k * 45, () => onWall(opened, k * 45, () => {
      turning.underside(LIGHT_GREY, [[-inner, -9.8], [inner, -9.8], [half, -apothem], [-half, -apothem]], FOOT);
      if (k === 0) {
        for (const [west, east, topWest, topEast] of [[OPENING, half, OPENING, TOP], [-half, -OPENING, -TOP, -OPENING]] as const) {
          wall(west, east);
          panel([east, EAVES, -apothem], [west, EAVES, -apothem], [topWest, FLAT, -TOP], [topEast, FLAT, -TOP]);
        }
        return;
      }
      wall(-half, half);
      for (const x of [-2.1, 2.1]) turning.louvres(SILVER, DARK_GREY, [x, 10.65, -apothem], OUTWARDS, 2.95, 2.75, 12);
      if (k % 2) {
        const tip: Point = [0, FLAT, -TOP * Math.SQRT2];
        turning.facet(SILVER, [half, EAVES, -apothem], [-half, EAVES, -apothem], tip);
        opened.facet(LINING, [-half, EAVES, -apothem], [half, EAVES, -apothem], tip);
      } else {
        panel([half, EAVES, -apothem], [-half, EAVES, -apothem], [-TOP, FLAT, -TOP], [TOP, FLAT, -TOP]);
        if (k !== 4) for (const x of [-1.95, 1.95]) addRoofLouvre(turning, x, onSlope);
      }
      turning.bar(SILVER, [half, FOOT, -apothem], [half, EAVES, -apothem], 0.16);
    }));
  }
  for (const side of [-1, 1]) {
    const strip = rectangle(TOP - OPENING, TOP * 2, [(side * (TOP + OPENING)) / 2, 0]);
    turning.plate(SILVER, strip, FLAT);
    opened.underside(LINING, strip, FLAT);
    const x = side * OPENING;
    turning.chain(LIGHT_GREY, [[x, FOOT, -apothem], [x, EAVES, -apothem], [x, FLAT, -TOP], [x, FLAT, TOP]], 0.32);
  }
  addRing(turning, LIGHT_GREY, [10, 10.75], [FOOT - 0.16, FOOT], 64);
}

/** One of the two bent boxes that close the opening. */
function addShutterHalf(kit: Kit, west: number, east: number): void {
  const { outer, inner } = SHUTTER;
  for (let k = 0; k < outer.length - 1; k++) {
    const [[z0, y0], [z1, y1]] = [outer[k], outer[k + 1]];
    const [[w0, v0], [w1, v1]] = [inner[k], inner[k + 1]];
    kit.quad(SILVER, [east, y1, z1], [west, y1, z1], [west, y0, z0], [east, y0, z0]);
    kit.quad(LINING, [west, v1, w1], [east, v1, w1], [east, v0, w0], [west, v0, w0]);
    kit.quad(SILVER, [east, v0, w0], [east, v1, w1], [east, y1, z1], [east, y0, z0]);
    kit.quad(SILVER, [west, v1, w1], [west, v0, w0], [west, y0, z0], [west, y1, z1]);
  }
  const [[back, top], [, low]] = [outer[0], inner[0]];
  kit.quad(SILVER, [west, low, back], [east, low, back], [east, top, back], [west, top, back]);
  const [[front, foot], [behind]] = [outer[3], inner[3]];
  kit.underside(LIGHT_GREY, rectangle(east - west, behind - front, [(west + east) / 2, (front + behind) / 2]), foot);
  // The red girder that stiffens the slope from below
  const [[z0, y0], [z1, y1]] = [inner[1], inner[2]];
  const x = west < 0 ? west + 1 : east - 1;
  kit.bar(SAFETY_RED, [x, y0 - 0.15, z0], [x, y1 - 0.15, z1], 0.2, 0.3);
}

/** The beams that the shutters slide along: they stick out to both sides. */
function addShutterRails(kit: Kit): void {
  const reach = PARTED + SHUTTER_WIDTH + 0.35;
  kit.box(WHITE, [0, 19.6, 5.6], [reach * 2, 0.6, 0.42]).box(WHITE, [0, FOOT + 0.2, -11.85], [reach * 2, 0.42, 0.6]);
  for (const side of [-1, 1]) {
    kit.bar(WHITE, [side * TOP, FLAT - 0.3, 5.5], [side * TOP, 19.8, 5.5], 0.4, 0.3);
    kit.bar(WHITE, [side * (reach - 0.4), FOOT + 0.1, -11.7], [side * 8, FOOT - 0.1, -7.6], 0.22);
    kit.bar(WHITE, [side * 6.6, FOOT + 0.1, -11.7], [side * 5.6, FOOT - 0.1, -9.6], 0.22);
  }
}

/** From the foot of the dome to the back of the shutters. */
function addClimb(kit: Kit): void {
  const [east, west] = [-3.2, -4.5];
  const x = (east + west) / 2;
  kit.deck(GALVANISED, WHITE, [[-TOP, 7], [TOP, 7], [TOP, 5.9], [-TOP, 5.9]], FLAT + 0.15, { rails: [0, 1, 3] });
  kit.stair(GALVANISED, WHITE, [x, EAVES + 0.3, 11.2], [x, FLAT + 0.15, 6.9], 0.8);
  kit.deck(GALVANISED, WHITE, [[west, 12.2], [east, 12.2], [east, 11.05], [west, 11.05]], EAVES + 0.2, { rails: [1, 3] });
  kit.ladder(WHITE, [x, FOOT + 0.5, 12.15], [x, EAVES + 0.3, 12.15], [0, 0, 1], true);
  for (const side of [west, east]) kit.bar(WHITE, [side, EAVES - 1, 11.05], [side, EAVES + 0.1, 12.1], 0.1);
}

// ─── The ring under the dome ─────────────────────────────────

const [RING, RING_LOW, RING_HIGH] = [10.65, 3.05, 7.1];
const RING_FACE = RING * Math.cos(Math.PI / 16);
/** Height of the telescope's floor and of the walkways that lead to it. */
const LEVEL = 4.2;
const SECTOR = 22.5;

/** Bearings in degrees: towards the other telescope, and out through the annexe. */
interface Site {
  link: number;
  annexe: number;
}
const BAADE: Site = { link: 318.2, annexe: 232 };
const CLAY: Site = { link: 138.2, annexe: 253 };

const between = (bearing: number, from: number, to: number) => (((bearing - from) % 360) + 360) % 360 < to - from;

/** Sixteen walls on a braced steel frame, every other one with a wall of louvres. */
function addRingBuilding(kit: Kit, { link, annexe }: Site): void {
  const outline = (radius: number) => bearingPolygon(16, radius, link + SECTOR / 2);
  kit.prism(PANELS, outline(RING), RING_LOW, RING_HIGH, null).underside(LIGHT_GREY, outline(RING), RING_LOW);
  kit.prism(LINING, [...outline(RING - 0.3)].reverse(), LEVEL, RING_HIGH, null);
  addRing(kit, OFF_WHITE, [RING - 0.9, RING - 0.1], [RING_HIGH - 0.05, RING_HIGH + 0.1], 64);
  kit.prism(PANELS, bearingPolygon(8, 7.6, link + SECTOR), INTO_GROUND, RING_LOW, null);
  for (let k = 0; k < 16; k++) {
    const bearing = link + k * SECTOR;
    const isBehindAnnexe = between(bearing, annexe - 34, annexe + 6);
    onWall(kit, bearing, () => {
      if (!isBehindAnnexe && k % 2) kit.louvres(OFF_WHITE, DARK_GREY, [0, 5.45, -RING_FACE], OUTWARDS, 3.1, 2.8, 12);
      if (!isBehindAnnexe && k % 2 === 0 && k) kit.louvres(LIGHT_GREY, BLACK, [0, 3.75, -RING_FACE], OUTWARDS, 1.95, 0.6, 4);
      if (k === 0) kit.box(LIGHT_GREY, [0, LEVEL + 1.35, -RING_FACE - 0.03], [3.4, 2.7, 0.12]).bar(DARK_GREY, [0, LEVEL, -RING_FACE - 0.1], [0, LEVEL + 2.7, -RING_FACE - 0.1], 0.05);
      const [x, z] = [(RING - 0.32) * Math.sin(Math.PI / 16), -(RING - 0.32) * Math.cos(Math.PI / 16)];
      kit.bar(WHITE, [x, 0.4, z], [x, RING_LOW, z], 0.34, 0.34, { up: OUTWARDS });
      kit.pipe(WHITE, [x, INTO_GROUND, z], [x, 0.5, z], 0.34, { sides: 16, isCapped: true });
      if (isBehindAnnexe || k === 0) return;
      for (const side of [-1, 1]) kit.bar(WHITE, [side * x, 0.5, z], [-side * x, RING_LOW - 0.15, z + side * 0.09], 0.17, 0.17, { up: OUTWARDS });
    });
  }
}

/** A walkway along some of the sixteen walls, with its railing outside. */
function addRingWalkway(kit: Kit, [from, to]: readonly [number, number], y: number): void {
  const outline = [onRound(RING, from), onRound(RING, to), onRound(RING + 1.5, to), onRound(RING + 1.5, from)].map(({ at: [x, , z] }) => [x, z] as const);
  kit.deck(GALVANISED, WHITE, outline, y, { rails: [2] }).underside(LIGHT_GREY, outline, y - 0.16);
  kit.chain(WHITE, [outline[2], outline[3]].map(([x, z]) => [x, y - 0.16, z] as const), 0.24);
}

// ─── The annexe ──────────────────────────────────────────────

/** Corners as they lie when the annexe points north. */
const ANNEXE: Record<'root' | 'corner' | 'front' | 'far' | 'heel', Point> = {
  root: [1.1, 0, -10.6], corner: [3.4, 0, -16.2], front: [3, 0, -17.6], far: [-3.3, 0, -17.4], heel: [-5.7, 0, -8.9],
};
const ANNEXE_HIGH = 6.9;

/** The wedge of two floors against the ring; `addOpenings` gets a point on its long side and the way out of that wall. */
function addAnnexe(kit: Kit, bearing: number, addOpenings: (kit: Kit, onSide: (share: number, y: number) => Point, out: Point) => void): void {
  const { root, corner, front, far, heel } = ANNEXE;
  onWall(kit, bearing, () => {
    const outline: Outline = [root, corner, front, far, heel, [0, 0, -7] as Point].map(([x, , z]) => [x, z] as const);
    const isBroader = (by: number): Outline => [root, [corner[0] + by, 0, corner[2]] as Point, [front[0] + by, 0, front[2] - by] as Point, [far[0] - by, 0, far[2] - by] as Point, heel, [0, 0, -7] as Point].map(([x, , z]) => [x, z] as const);
    kit.prism(PANELS, outline, INTO_GROUND, ANNEXE_HIGH, LIGHT_GREY);
    kit.prism(PANELS, isBroader(0.1), INTO_GROUND, 0.3, OFF_WHITE).prism(PANELS, isBroader(0.05), INTO_GROUND, 0.55, OFF_WHITE);
    kit.chain(WHITE, [root, corner, front, far, heel].map(([x, , z]) => [x, ANNEXE_HIGH, z] as const), 0.14);
    for (const x of [2.05, 0.65, -0.75]) kit.window(LIGHT_GREY, [x, 5.3, mix(front, far, (front[0] - x) / 6.3)[2]], OUTWARDS, 0.72, 1.45);
    kit.window(LIGHT_GREY, [-2.1, 1.7, -17.45], OUTWARDS, 0.72, 1.3);
    const length = Math.hypot(corner[0] - root[0], corner[2] - root[2]);
    const out: Point = [-(corner[2] - root[2]) / length, 0, (corner[0] - root[0]) / length];
    addOpenings(kit, (share, y) => { const [x, , z] = mix(root, corner, share); return [x, y, z]; }, out);
  });
}

// ─── The building between the domes ──────────────────────────

/** Along the line between the telescopes, metres from the Baade Telescope, and across it: the north-east is positive. */
const WORKSHOP = { near: 21.5, far: 43.4, west: -7.8, east: 9, eaves: 9.8, ridge: 10.9 };

/** A broad bridge at the level of the telescopes, on posts. */
function addBridge(kit: Kit, [near, far]: readonly [number, number], [west, east]: readonly [number, number]): void {
  const outline: Outline = [[west, -near], [east, -near], [east, -far], [west, -far]];
  kit.deck(GALVANISED, WHITE, outline, LEVEL, { rails: [1, 3] }).underside(LIGHT_GREY, outline, LEVEL - 0.16);
  for (const x of [west + 0.2, east - 0.2]) {
    kit.girder(WHITE, [x, LEVEL - 0.42, -near], [x, LEVEL - 0.42, -far], 0.24, 0.5);
    for (const z of [near + (far - near) * 0.35, far - 0.8]) kit.bar(WHITE, [x, INTO_GROUND, -z], [x, LEVEL - 0.6, -z], 0.32);
  }
}

function addWorkshop(kit: Kit): void {
  const { near, far, west, east, eaves, ridge } = WORKSHOP;
  const middle = (west + east) / 2;
  const cladding = sheeted('#dfe1df', { width: 1.05, height: 20, rib: 0.35, ribDepth: 0.2, seam: 0.03, dirt: 0.25 });
  const roof = sheeted('#eceeee', { width: 0.6, height: 30, seam: 0.04, metalness: 0.2 });
  kit.prism(cladding, [[west, -near], [east, -near], [east, -far], [west, -far]], INTO_GROUND, eaves, null);
  kit.facet(cladding, [west, eaves, -near], [east, eaves, -near], [middle, ridge, -near]);
  kit.facet(cladding, [east, eaves, -far], [west, eaves, -far], [middle, ridge, -far]);
  const [front, back] = [-near + 0.25, -far - 0.25];
  kit.quad(roof, [east + 0.2, eaves, front], [east + 0.2, eaves, back], [middle, ridge + 0.05, back], [middle, ridge + 0.05, front]);
  kit.quad(roof, [west - 0.2, eaves, back], [west - 0.2, eaves, front], [middle, ridge + 0.05, front], [middle, ridge + 0.05, back]);
  for (const z of [front, back]) kit.chain(WHITE, [[west - 0.2, eaves - 0.08, z], [middle, ridge - 0.05, z], [east + 0.2, eaves - 0.08, z]], 0.2);
  // Mirrors pass through the tall door at the level of the bridge
  const towardsBaade: Point = [0, 0, 1];
  const door: Surface = sheeted('#c3c8c9', { width: 8.4, height: 0.62, seam: 0.04 });
  kit.box(door, [1, LEVEL + 2.6, -near + 0.05], [8.4, 5.2, 0.14]);
  kit.chain(LIGHT_GREY, [[-3.25, LEVEL, -near + 0.1], [-3.25, LEVEL + 5.25, -near + 0.1], [5.25, LEVEL + 5.25, -near + 0.1], [5.25, LEVEL, -near + 0.1]], 0.16);
  kit.box(DARK_GREY, [-2.2, 1.5, -near + 0.04], [3.6, 3, 0.1]).box(DARK_GREY, [3.4, 1.5, -near + 0.04], [3.6, 3, 0.1]);
  kit.door(DOOR, LIGHT_GREY, [-5.6, LEVEL, -near], towardsBaade, 1, 2.1);
  kit.louvres(LIGHT_GREY, DARK_GREY, [-5.4, 8.2, -near], towardsBaade, 1.25, 0.95, 6);
  for (const z of [-27, -32, -37]) kit.window(LIGHT_GREY, [west, 5.6, z], [-1, 0, 0], 1.2, 1.1, { panes: 2 });
  kit.door(DOOR, LIGHT_GREY, [west, 0, -24], [-1, 0, 0], 1, 2.1);
  // A water tank at the north corner
  kit.pipe(WHITE, [9.9, INTO_GROUND, -44.7], [9.9, 3.6, -44.7], 1.2, { sides: 28, isCapped: true });
}

/** Two flights up to the bridge, beside the workshop. */
function addBridgeStair(kit: Kit): void {
  const [west, east, back] = [-8.9, -3, -21.4];
  kit.deck(GALVANISED, WHITE, [[west, -19.9], [east, -19.9], [east, back], [west, back]], LEVEL, { rails: [3] });
  kit.railing(WHITE, [[west + 1.3, LEVEL, -19.9], [east, LEVEL, -19.9]]);
  const x = west + 0.65;
  kit.stair(GALVANISED, WHITE, [x, 2.1, -16.5], [x, LEVEL, -19.9], 1.1);
  kit.deck(GALVANISED, WHITE, [[west, -15.1], [west + 1.3, -15.1], [west + 1.3, -16.5], [west, -16.5]], 2.1, { rails: [1, 3] });
  kit.stair(GALVANISED, WHITE, [x, -0.2, -11.4], [x, 2.1, -15.1], 1.1);
  for (const [cx, cz, y] of [[west + 0.1, -15.2, 2], [west + 1.2, -15.2, 2], [west + 0.1, -20, LEVEL - 0.1], [-5, -20, LEVEL - 0.1]] as const) kit.bar(WHITE, [cx, INTO_GROUND, cz], [cx, y, cz], 0.2);
}

// ─── Both telescopes ─────────────────────────────────────────

function magellan(sizes: EnclosureSizes, site: Site, addSurroundings: (kit: Kit) => void): EnclosureModel {
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  addOctagon(parts, sizes.diameter / 2);
  addShutterRails(turning);
  addClimb(turning);
  addShutterHalf(shut, -SHUTTER_WIDTH, -0.02);
  addShutterHalf(shut, 0.02, SHUTTER_WIDTH);
  addShutterHalf(opened, -PARTED - SHUTTER_WIDTH, -PARTED);
  addShutterHalf(opened, PARTED, PARTED + SHUTTER_WIDTH);
  // The windscreen stands in the lower part of the opening
  opened.box(LIGHT_GREY, [0, (FOOT + 11) / 2, -10.7], [OPENING * 2, 11 - FOOT, 0.12]);
  for (const y of [8.5, 9.75, 11]) opened.bar(DARK_GREY, [-OPENING, y, -10.8], [OPENING, y, -10.8], 0.14);
  addRingBuilding(fixed, site);
  addFloor(fixed, RING - 0.4, LEVEL);
  addSurroundings(fixed);
  const blue = painted('#4d6f97');
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror: sizes.mirror, focal: 8.125, secondary: 1.35, top: 9.1, axle: 1.2, steel: STEEL, middle: STEEL, cell: blue },
    { floor: LEVEL, axis: 8.7, arm: 4.1, track: 4.5, platform: 2.4, steel: STEEL, arms: blue }));
}

export const baade = (sizes: EnclosureSizes): EnclosureModel => magellan(sizes, BAADE, kit => {
  const { link, annexe } = BAADE;
  onWall(kit, link, () => {
    addBridge(kit, [RING_FACE, WORKSHOP.near], [-3, 4.8]);
    addWorkshop(kit);
    addBridgeStair(kit);
  });
  // The walkway passes a door and goes down three steps to the annexe
  const corner = link - SECTOR / 2;
  addRingWalkway(kit, [corner - SECTOR, corner], LEVEL);
  addRingWalkway(kit, [corner - 2 * SECTOR, corner - SECTOR], LEVEL);
  addRingWalkway(kit, [corner - 3 * SECTOR, corner - 2 * SECTOR], LEVEL - 0.6);
  onWall(kit, link - 2 * SECTOR, () => kit.door(DOOR, LIGHT_GREY, [0.4, LEVEL, -RING_FACE], OUTWARDS, 1, 2.1));
  addAnnexe(kit, annexe, (_, onSide, out) => {
    const beside = (share: number): readonly [number, number] => { const [x, , z] = onSide(share, 0); return [x + out[0] * 1.3, z + out[2] * 1.3]; };
    const along = (share: number): readonly [number, number] => { const [x, , z] = onSide(share, 0); return [x, z]; };
    kit.deck(GALVANISED, WHITE, [along(0.05), beside(0.05), beside(0.85), along(0.85)], LEVEL - 0.6, { rails: [1, 2] });
    kit.door(DOOR, LIGHT_GREY, onSide(0.45, LEVEL - 0.6), out, 1.9, 2.1).window(LIGHT_GREY, onSide(0.38, LEVEL + 0.5), out, 0.6, 1.7);
    kit.door(DOOR, LIGHT_GREY, onSide(0.4, 0), out, 1, 2.1).window(LIGHT_GREY, onSide(0.22, 1.15), out, 0.45, 1.9);
    kit.ladder(WHITE, onSide(0.16, LEVEL - 0.6), onSide(0.16, ANNEXE_HIGH + 0.2), out);
  });
  const [x, , z] = onRound(19.8, 259.8).at;
  kit.pipe(CONCRETE, [x, INTO_GROUND, z], [x, 0.5, z], 0.35, { sides: 16, isCapped: true }).pipe(WHITE, [x, 0.5, z], [x, 7.4, z], 0.16, { sides: 12, isCapped: true });
  kit.bar(DARK_GREY, [x - 0.5, 7.5, z], [x + 0.5, 7.5, z], 0.05).bar(DARK_GREY, [x, 7.4, z], [x, 8.1, z], 0.05);
});

export const clay = (sizes: EnclosureSizes): EnclosureModel => magellan(sizes, CLAY, kit => {
  const distance = 60.1;
  onWall(kit, CLAY.link, () => addBridge(kit, [RING_FACE, distance - WORKSHOP.far], [-4.2, 3.4]));
  addAnnexe(kit, CLAY.annexe, (_, onSide, out) => {
    kit.window(LIGHT_GREY, onSide(0.6, 5.2), out, 1.1, 1.3);
    for (const share of [0.22, 0.47, 0.74]) kit.window(LIGHT_GREY, onSide(share, 1.6), out, 1, 1.35);
  });
});
