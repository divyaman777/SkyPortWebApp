/**
 * lamost.ts
 *
 * LAMOST does not turn. A flat mirror under a low dome catches the starlight
 * and sends it south, up a long sloping tunnel, to a second mirror in the
 * tallest of three towers; the light meets halfway. The directions follow the
 * published optics. Widths were measured in a satellite view, heights in a
 * photo taken from the east.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit, type Outline } from '../kit';
import { rectangle } from '../mounts';
import { steerable, type SteerableModel } from '../steerable';
import { BLACK, DARK_GREY, GALVANISED, LIGHT_GREY, matt, OFF_WHITE, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addArch, addRing, goredSkin, roundedRectangle } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureParts, type EnclosureSizes } from './observatory';
import { MIRROR } from './optical';
import { DOOR, INTO_GROUND } from './round-dome';

const DEGREE = Math.PI / 180;
const TILES = sheeted('#eef0ec', { width: 2.4, height: 0.95, seam: 0.022, roughness: 0.42, dirt: 0.3 });
const PLASTER = sheeted('#e2e4e0', { width: 60, height: 60, seam: 0.001, roughness: 0.6, dirt: 0.4 });
const LINING = matt('#4a4c4b');

// Everything is drawn from the middle of the first mirror: x to the east, z to the south
/** The first mirror as seen from the coordinates of the site. */
const FIRST_MIRROR: Point = [-1.6, 0, 8];
const MIRROR_HEIGHT = 17;
/** The light climbs by this angle to the second mirror, twice its focal length away. */
const CLIMB = 25 * DEGREE;
const BETWEEN_MIRRORS = 40;

/** A point on the axis of the telescope. */
const onAxis = (distance: number): Point => [0, MIRROR_HEIGHT + distance * Math.sin(CLIMB), distance * Math.cos(CLIMB)];

const toPoint = (y: number) => ([x, z]: readonly [number, number]): Point => [x, y, z];

// ─── The dome on its rails ───────────────────────────────────

const [RAIL, RAIL_REACH, RAIL_HALF] = [17, 20.8, 7.5];
const DOME = 7.2;
/** Where each half of the dome stands when it is open: on the round ends of the frame. */
const PARKED = RAIL_REACH - RAIL_HALF;

/** A beam that follows a closed outline. */
function addRingBeam(kit: Kit, surface: Surface, [west, east, half]: readonly [number, number, number], width: number, [low, high]: readonly [number, number]): void {
  const along = (by: number) => roundedRectangle([west + by, east - by], [by - half, half - by], half - by, 10);
  const [outer, inner] = [along(0), along(width)];
  kit.prism(surface, outer, low, high, null).prism(surface, [...inner].reverse(), low, high, null);
  outer.forEach((a, k) => {
    const next = (k + 1) % outer.length;
    const [b, c, d] = [outer[next], inner[next], inner[k]];
    const [up, down] = [toPoint(high), toPoint(low)];
    kit.quad(surface, up(a), up(b), up(c), up(d)).quad(surface, down(b), down(a), down(d), down(c));
  });
}

/** Round columns with three rings of beams, longer than the dome so that both halves can roll away. */
function addRailFrame(kit: Kit): void {
  const ends = [-RAIL_REACH, RAIL_REACH, RAIL_HALF] as const;
  addRingBeam(kit, PLASTER, ends, 0.85, [RAIL - 1.4, RAIL]);
  for (const high of [12.95, 9.2, 5.4]) addRingBeam(kit, PLASTER, [ends[0] + 0.1, ends[1] - 0.1, ends[2] - 0.1], 0.5, [high - 0.75, high]);
  const inset = RAIL_HALF - 0.45;
  const places: (readonly [number, number])[] = [7, 12.2].flatMap(x => [[x, inset], [x, -inset]] as const);
  for (const angle of [59, 11, -11, -59]) places.push([PARKED + Math.cos(angle * DEGREE) * inset, Math.sin(angle * DEGREE) * inset]);
  for (const side of [-1, 1]) for (const [x, z] of places) kit.pipe(PLASTER, [side * x, INTO_GROUND, z], [side * x, RAIL - 1.3, z], 0.39, { sides: 16 });
  for (const x of [-17.2, -12.2, -7, 7, 12.2, 17.2]) {
    const half = Math.abs(x) > PARKED ? Math.sqrt(inset ** 2 - (Math.abs(x) - PARKED) ** 2) : inset;
    kit.box(PLASTER, [x, RAIL - 0.75, 0], [1, 1.1, half * 2]);
  }
  for (const z of [-DOME, DOME]) kit.box(GALVANISED, [0, RAIL + 0.03, z], [PARKED * 2, 0.08, 0.14]);
}

/** The rooms under the first mirror, inside the frame. */
function addMirrorHouse(kit: Kit): void {
  const [half, deep, high] = [6.6, 6, 16.6];
  const outline = rectangle(half * 2, deep * 2);
  kit.prism(PLASTER, outline, INTO_GROUND, high, null).prism(LINING, [...rectangle(half * 2 - 0.4, deep * 2 - 0.4)].reverse(), 13.5, high, null).plate(LIGHT_GREY, outline, 13.5);
  kit.prism(PLASTER, rectangle(3.2, 5.4, [8.2, 1.3]), INTO_GROUND, 12.9, OFF_WHITE);
  for (const side of [-1, 1]) {
    const out: Point = [side, 0, 0];
    for (const z of [-4.2, -1.4, 1.6, 4.4]) kit.window(LIGHT_GREY, [side * half, 14.5, z], out, 1.5, 1.2, { panes: 2 });
    kit.box(DOOR, [side * half, 1.4, -4.3], [0.12, 2.8, 2.6]);
  }
}

/** The western half reaches over the eastern one and seals it with a dark edge. */
function addDomeHalf(kit: Kit, side: -1 | 1, isOpen: boolean): void {
  const radius = side > 0 ? DOME : DOME + 0.13;
  const skin = goredSkin('#f0f1ee', DOME, 32, { height: 0.94, seam: 0.018, roughness: 0.4, dirt: 0.2 });
  const profile = Array.from({ length: 25 }, (_, k) => [Math.cos((k / 24) * 90 * DEGREE) * radius, Math.sin((k / 24) * 90 * DEGREE) * radius] as const);
  const half = { sides: 40, start: side > 0 ? -Math.PI / 2 : Math.PI / 2, sweep: Math.PI };
  kit.at([isOpen ? side * PARKED : 0, RAIL + 0.1, 0], 0, () => {
    kit.shell(skin, profile, half);
    kit.shell(WHITE, [[radius + 0.1, 0], [radius + 0.1, 0.32], [radius, 0.36]], half);
    if (isOpen) kit.shell(LINING, profile.map(([r, y]) => [r * 0.975, y * 0.975] as const), { ...half, isInside: true });
    addArch(kit, side > 0 ? WHITE : BLACK, { x: 0, width: 0.16, inner: radius * 0.97, outer: radius + 0.05, angles: [0, 180] });
  });
}

// ─── The sloping tunnel ──────────────────────────────────────

const [TUNNEL_NORTH, FOCUS_SOUTH] = [13, 23.3];
const undersideAt = (z: number) => 8.2 + 0.559 * z;
const ridgeAt = (z: number) => 18.6 + 0.568 * z;
const halfWidthAt = (z: number) => 4.55 + (z - TUNNEL_NORTH) * 0.0667;

/** Half a section across the tunnel, from its underside to its ridge: shares of the half width and of the height. */
const HALF_SECTION: (readonly [across: number, up: number])[] = [
  [0.9, 0], [0.98, 0.03], [1, 0.08], [1, 0.27], [1, 0.45],
  ...[12, 24, 36, 48, 60, 70, 80, 90].map((angle): [number, number] => [Math.cos(angle * DEGREE), 0.45 + 0.55 * Math.sin(angle * DEGREE)]),
];
/** From the eastern lower edge over the ridge to the western one. */
const SECTION = [...HALF_SECTION, ...HALF_SECTION.slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)];

/** Its south end curls outwards like a horn: height as a share of the section, and distance from the first mirror. */
const HORN = [[0, 41.5], [0.05, 42.8], [0.15, 44], [0.46, 44.7], [0.79, 45], [0.9, 46.3], [1, 48.2]] as const;
const between = ([u0, z0]: readonly [number, number], [u1, z1]: readonly [number, number], u: number) => z0 + ((z1 - z0) * (u - u0)) / (u1 - u0);
function hornAt(up: number): number {
  const k = Math.max(1, HORN.findIndex(([share]) => share >= up));
  return between(HORN[k - 1], HORN[k], up);
}

interface Bore { size: number; floor: number; to: (up: number) => number }
const OUTSIDE: Bore = { size: 1, floor: -Infinity, to: hornAt };
/** What the light passes through; its floor starts above the wall under the opening. */
const SILL = 19.4;
const INSIDE: Bore = { size: 0.88, floor: SILL, to: () => 41 };

function sectionAt(turn: number): readonly [across: number, up: number] {
  const place = Math.max(0, Math.min(1, turn)) * (SECTION.length - 1);
  const k = Math.min(SECTION.length - 2, Math.floor(place));
  const [[x0, y0], [x1, y1]] = [SECTION[k], SECTION[k + 1]];
  return [x0 + (x1 - x0) * (place - k), y0 + (y1 - y0) * (place - k)];
}

/** A point on the tunnel's skin: `turn` 0 to 1 across the section, `along` 0 to 1 from north to south. */
function onTunnel({ size, floor, to }: Bore, turn: number, along: number): Point {
  const [across, up] = sectionAt(turn);
  const z = TUNNEL_NORTH + (to(up) - TUNNEL_NORTH) * along;
  const [low, high] = [undersideAt(z), ridgeAt(z)];
  const inset = ((1 - size) / 2) * (high - low);
  const bottom = Math.max(floor, low + inset);
  return [across * halfWidthAt(z) * size, bottom + (high - inset - bottom) * up, z];
}

function addTunnel({ fixed, shut, opened }: EnclosureParts): void {
  const across = SECTION.length - 1;
  const slope = Math.hypot(1, 0.565);
  const onSkin = (_: number, __: number, [x, y, z]: Point) => [z * slope, y - 0.565 * z + (Math.abs(x) < 2 ? x : 0)] as const;
  fixed.sheet(TILES, (u, v) => onTunnel(OUTSIDE, u, v), across, 18, onSkin);
  fixed.sheet(TILES, (u, v) => { const [x, y, z] = onTunnel(OUTSIDE, 0, v); return [x * (2 * u - 1), y, z]; }, 1, 12);
  // The end wall follows the horn
  const steps = 24;
  const widthAt = (up: number) => {
    const k = Math.max(1, HALF_SECTION.findIndex(([, y]) => y >= up));
    const [[x0, y0], [x1, y1]] = [HALF_SECTION[k - 1], HALF_SECTION[k]];
    return between([y0, x0], [y1, x1], up);
  };
  fixed.sheet(TILES, (u, v) => {
    const z = hornAt(v);
    return [(2 * u - 1) * widthAt(v) * halfWidthAt(z), undersideAt(z) + (ridgeAt(z) - undersideAt(z)) * v, z];
  }, 8, steps, (_, __, [x, y]) => [x, y]);
  addTunnelMouth(fixed, shut, opened);
  opened.sheet(LINING, (u, v) => onTunnel(INSIDE, 1 - u, v), across, 6);
  addCap(opened, LINING, SECTION.map((_, k) => onTunnel(INSIDE, k / across, 1)), 36);
  for (const side of [-1, 1]) for (const [z, y] of [[37.9, 32.7], [34, 30.7], [30, 28.9], [26.1, 27], [22, 25.1]] as const) addShutteredWindow(fixed, side, y, z);
}

/** Closes a section across the tunnel, seen from the north; `middle` is the height that the pieces meet at. */
function addCap(kit: Kit, surface: Surface, rim: readonly Point[], middle: number): void {
  rim.forEach((p, k) => { kit.facet(surface, [0, middle, p[2]], rim[(k + 1) % rim.length], p); });
}

/** The opening in the north through which the light comes in, closed by day. */
function addTunnelMouth(fixed: Kit, shut: Kit, opened: Kit): void {
  const across = SECTION.length - 1;
  const rim = (size: number, u: number): Point => onTunnel({ ...INSIDE, size, floor: size === 1 ? SILL - 0.1 : SILL }, u, 0);
  fixed.sheet(TILES, (u, v) => { const [a, b] = [rim(0.8, u), rim(1, u)]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, TUNNEL_NORTH]; }, across, 1, (_, __, [x, y]) => [x, y]);
  const mouth = SECTION.map((_, k) => rim(0.8, k / across));
  fixed.chain(LIGHT_GREY, mouth.map(([x, y, z]) => [x, y, z - 0.05] as const), 0.16, true);
  addCap(shut, sheeted('#c9cecd', { width: 9, height: 0.5, seam: 0.03 }), mouth.map(([x, y, z]) => [x, y, z + 0.12] as const), SILL + 1.5);
  opened.box(DARK_GREY, [0, SILL + 0.1, TUNNEL_NORTH + 0.4], [6.4, 0.2, 0.8]);
}

function addShutteredWindow(kit: Kit, side: number, y: number, z: number): void {
  const x = side * halfWidthAt(z);
  kit.box(OFF_WHITE, [x, y, z], [0.1, 2.85, 1.46]);
  kit.bar(LIGHT_GREY, [x, y + 1.45, z - 0.8], [x, y + 1.45, z + 0.8], 0.3, 0.1);
  for (const end of [-0.75, 0.75]) kit.bar(LIGHT_GREY, [x, y - 1.42, z + end], [x, y + 1.42, z + end], 0.16, 0.06);
}

// ─── The two towers under the tunnel ─────────────────────────

const [TOWER_FOOT, PARAPET] = [INTO_GROUND, 24];

/** Walls whose top follows a slope. */
function addWallsUpTo(kit: Kit, outline: Outline, topAt: (z: number) => number): void {
  outline.forEach(([x0, z0], k) => {
    const [x1, z1] = outline[(k + 1) % outline.length];
    kit.quad(TILES, [x0, TOWER_FOOT, z0], [x1, TOWER_FOOT, z1], [x1, topAt(z1), z1], [x0, topAt(z0), z0]);
  });
}

/** The middle tower with the instruments: two round ends on either side of the tunnel. */
function addFocusTower(kit: Kit): void {
  const [north, south, reach] = [12.1, FOCUS_SOUTH, 11.4];
  const [middle, radius, inner] = [(north + south) / 2, (south - north) / 2, 4.5];
  const wing = (side: number, by: number): Outline => {
    const [near, r] = [side * (inner + by), radius - by];
    const end = Array.from({ length: 17 }, (_, k): [number, number] => {
      const angle = (90 - (k / 16) * 180) * DEGREE;
      return [side * (reach - radius + Math.cos(angle) * r), middle + side * Math.sin(angle) * r];
    });
    return [[near, middle + side * r], ...end, [near, middle - side * r]];
  };
  for (const side of [-1, 1]) {
    kit.prism(TILES, wing(side, 0), TOWER_FOOT, PARAPET, null).prism(PLASTER, [...wing(side, 0.3)].reverse(), PARAPET - 1, PARAPET, null).plate(LIGHT_GREY, wing(side, 0.3), PARAPET - 1);
    const [outer, inset] = [wing(side, 0), wing(side, 0.3)].map(outline => outline.map(toPoint(PARAPET)));
    outer.slice(0, -1).forEach((a, k) => kit.quad(WHITE, a, outer[k + 1], inset[k + 1], inset[k]));
  }
  const below = rectangle(inner * 2 + 0.1, FOCUS_SOUTH - TUNNEL_NORTH, [0, (FOCUS_SOUTH + TUNNEL_NORTH) / 2]);
  addWallsUpTo(kit, below, z => Math.max(SILL, undersideAt(z) + 0.3));
  // On the roofs: a hut in the west, air ducts in the east
  kit.box(OFF_WHITE, [-8.1, PARAPET - 0.4, 18], [3.6, 1.4, 5]);
  for (const [z, high] of [[16.2, 0.75], [17.6, 0.95], [19, 0.75]] as const) kit.pipe(GALVANISED, [6.5, PARAPET + high - 0.35, z], [9.6, PARAPET + high - 0.35, z], 0.4, { sides: 16, isCapped: true });
  kit.pipe(GALVANISED, [8.8, PARAPET - 1, 20.5], [8.8, PARAPET + 0.7, 20.5], 0.32, { sides: 14, isCapped: true });
  kit.door(DOOR, LIGHT_GREY, [0, 0, FOCUS_SOUTH], [0, 0, 1], 1.8, 2.3);
}

/** The tallest tower, which carries the second mirror, with a lower stair tower at its back. */
function addMirrorTower(kit: Kit): void {
  const mainTower = roundedRectangle([-6.2, 6.2], [33.5, 43.4], 4.7, 10);
  addWallsUpTo(kit, mainTower, z => undersideAt(z) + 0.4);
  const stairTower = roundedRectangle([-5.4, 5.4], [41.2, 46.9], 1.8, 5);
  const top = 32.9;
  kit.prism(TILES, stairTower, TOWER_FOOT, top, LIGHT_GREY);
  kit.chain(OFF_WHITE, stairTower.map(toPoint(top)), 0.2, true);
  kit.door(DOOR, LIGHT_GREY, [2.6, -1, 46.9], [0, 0, 1], 1.4, 2.3);
}

/** Bridges between the towers, on two levels. */
function addBridges(kit: Kit): void {
  const bridge = (y: number, north: number, south: number) => {
    const outline = rectangle(1.5, south - north, [0, (north + south) / 2]);
    kit.deck(OFF_WHITE, GALVANISED, outline, y, { rails: [1, 3], thickness: 0.3 }).underside(OFF_WHITE, outline, y - 0.3);
  };
  for (const y of [18.7, 9.8]) {
    bridge(y, FOCUS_SOUTH, 33.8);
    kit.door(DOOR, LIGHT_GREY, [0, y, FOCUS_SOUTH], [0, 0, 1], 1, 2.1).door(DOOR, LIGHT_GREY, [0, y, 33.5], [0, 0, -1], 1, 2.1);
  }
  bridge(9.8, 5.9, TUNNEL_NORTH);
  // A balcony below the opening of the tunnel
  kit.deck(OFF_WHITE, GALVANISED, rectangle(3, 1.3, [0, TUNNEL_NORTH - 0.65]), 14.8, { rails: [1, 2, 3], thickness: 0.2 });
  kit.ladder(GALVANISED, [2.2, 9.8, TUNNEL_NORTH - 0.1], [2.2, 16, TUNNEL_NORTH - 0.1], [0, 0, -1], true);
}

// ─── The telescope ───────────────────────────────────────────

/** Across the flats of one hexagon of 1.1 m, and between two columns of them. */
const [PITCH, COLUMN] = [0.953, 0.825];

/** Hexagons in columns along z, facing +y; a hollow mirror curves up towards its rim. */
function addHexagons(kit: Kit, columns: readonly number[], curvature = 0): void {
  columns.forEach((count, i) => {
    for (let j = 0; j < count; j++) {
      const [x, z] = [(i - (columns.length - 1) / 2) * COLUMN, (j - (count - 1) / 2) * PITCH];
      const lift = (px: number, pz: number): Point => [px, (px * px + pz * pz) * curvature, pz];
      const corners = Array.from({ length: 6 }, (_, k) => {
        const angle = (-k * Math.PI) / 3;
        return lift(x + Math.cos(angle) * 0.537, z + Math.sin(angle) * 0.537);
      });
      corners.forEach((p, k) => kit.triangle(MIRROR, lift(x, z), p, corners[(k + 1) % 6]));
    }
  });
}

/** A flat lattice of tubes behind the hexagons, held by a six-sided frame. */
function addMirrorCell(kit: Kit, [across, along]: readonly [number, number], steel: Surface): void {
  const corners = (y: number): Point[] => [[0, y, -along], [across, y, -along / 2], [across, y, along / 2], [0, y, along], [-across, y, along / 2], [-across, y, -along / 2]];
  const [front, back] = [corners(-0.25), corners(-1.35)];
  for (const frame of [front, back]) kit.chain(steel, frame, 0.18, true);
  front.forEach((p, k) => { kit.bar(steel, p, back[k], 0.12).bar(steel, p, back[(k + 1) % 6], 0.1); });
  for (let k = 0; k < 3; k++) kit.bar(steel, back[k], back[k + 3], 0.16).bar(steel, front[k], front[k + 3], 0.12);
}

/** Two mirrors and the round surface with the fibres between them. */
function reflectingSchmidt(): SteerableModel {
  const [fixed, turning, tipping] = [new Kit(), new Kit(), new Kit()];
  const steel = painted('#8b98ab');
  addHexagons(tipping, [4, 5, 6, 5, 4]);
  addMirrorCell(tipping, [2.4, 3.1], steel);
  tipping.pipe(LIGHT_GREY, [-3.1, -0.6, 0], [3.1, -0.6, 0], 0.22, { sides: 16 });
  const floor = 13.5 - MIRROR_HEIGHT;
  fixed.at([0, MIRROR_HEIGHT, 0], 0, () => {
    addRing(fixed, LIGHT_GREY, [2.4, 3], [floor, floor + 0.5], 40);
    for (const side of [-1, 1]) {
      fixed.box(steel, [side * 3.1, (floor - 0.2) / 2, 0], [0.4, -floor - 0.2, 1.1]);
      fixed.pipe(LIGHT_GREY, [side * 2.8, -0.6, 0], [side * 3.4, -0.6, 0], 0.5, { sides: 20, isCapped: true });
    }
    fixed.box(steel, [0, floor + 0.65, 0], [6.6, 0.4, 1.6]);
  });
  const second = onAxis(BETWEEN_MIRRORS);
  const facingBack = new THREE.Matrix4().makeRotationX(-Math.PI / 2 - CLIMB).setPosition(...second);
  fixed.within(facingBack, () => {
    addHexagons(fixed, [4, 5, 6, 7, 6, 5, 4], 1 / (4 * BETWEEN_MIRRORS / 2));
    addMirrorCell(fixed, [3.2, 3.7], steel);
  });
  // The light meets halfway back, at the ends of the fibres
  const [focus, behind] = [onAxis(BETWEEN_MIRRORS / 2), onAxis(BETWEEN_MIRRORS / 2 - 1.3)];
  fixed.pipe(BLACK, behind, focus, 0.95, { sides: 32, isCapped: true });
  for (const x of [-1, 1]) fixed.bar(steel, behind, [x * 3, SILL + 0.3, behind[2]], 0.18);
  const model = steerable({ fixed: fixed.build(), turning: turning.build(), tipping: tipping.build(), axis: MIRROR_HEIGHT, height: second[1] + 3.4, radius: 7 });
  // Halfway between the star and the second mirror, both counted from the northern horizon
  return { ...model, aim: (_, elevation) => model.aim(0, (elevation + Math.PI - CLIMB) / 2) };
}

/** Elevation of the nearest point of the meridian, counted from the northern horizon over the zenith. */
const onMeridian = (azimuth: number, elevation: number) => Math.atan2(Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth));

export function lamost(sizes: EnclosureSizes): EnclosureModel {
  const parts = newEnclosure();
  const { fixed, shut, opened } = parts;
  for (const kit of [shut, opened]) for (const side of [-1, 1] as const) kit.at(FIRST_MIRROR, 0, () => addDomeHalf(kit, side, kit === opened));
  fixed.at(FIRST_MIRROR, 0, () => {
    addRailFrame(fixed);
    addMirrorHouse(fixed);
    addFocusTower(fixed);
    addMirrorTower(fixed);
    addBridges(fixed);
  });
  fixed.at(FIRST_MIRROR, 0, () => shut.at(FIRST_MIRROR, 0, () => opened.at(FIRST_MIRROR, 0, () => addTunnel(parts))));
  const model = enclosure(parts, sizes, () => {
    const telescope = reflectingSchmidt();
    telescope.object.position.set(...FIRST_MIRROR);
    return telescope;
  });
  // The building stands still: only the first mirror follows the stars, close to the meridian
  return { ...model, aim: (azimuth, elevation) => model.aim(0, onMeridian(azimuth, elevation)) };
}
