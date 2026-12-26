/**
 * dish.ts
 *
 * Steerable dish antennas: the reflector that tips, and the mounts that turn.
 * Diameters, focal lengths and heights come from the site's fact sheet; the
 * shape of the steelwork follows photographs of each type.
 */

import * as THREE from 'three';
import { Assembly, CONCRETE, DARK, GREY, midpoint, paint, ring, STEEL, WHITE, type Point } from './assembly';

export type MountKind = 'alidade' | 'dsn70' | 'head' | 'pedestal' | 'xy' | 'tower' | 'yoke' | 'offset';

export interface DishSpec {
  mount: MountKind;
  diameter: number;
  /** Focal length over diameter. */
  focalRatio?: number;
  /** Height of the axis the dish tips around. */
  axisHeight?: number;
  /** Height of the whole antenna with the dish pointing straight up. */
  overallHeight?: number;
  legs?: 0 | 3 | 4;
  subreflector?: number;
  /** Panels hide the framework behind the dish. */
  closedBack?: boolean;
  /** Wire mesh that one can see through. */
  isMesh?: boolean;
  /** A tall cone of receivers in the middle of the dish. */
  feedCone?: boolean;
  /** Diameter of the rail the mount rolls on. */
  track?: number;
  /** Radius of the big gear wheel that tips the dish. */
  gearRadius?: number;
  towerHeight?: number;
  /** Fewer parts, for arrays of dozens. */
  isSimple?: boolean;
}

export interface SteerableModel {
  object: THREE.Group;
  /** Turns to an azimuth (0 = north, clockwise) and an elevation above the horizon, in radians. */
  aim(azimuth: number, elevation: number): void;
  height: number;
  radius: number;
}

const DEFAULT_FOCAL_RATIO = 0.38;

// ─── Reflector panels ────────────────────────────────────────

const PANEL_RINGS = 7;
const PANELS_AROUND = 6; // repeated eight times around the dish

/** Seams between the panels, and small differences between them. */
function panelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const context = canvas.getContext('2d')!;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [width, height] = [canvas.width / PANELS_AROUND, canvas.height / PANEL_RINGS];
  for (let row = 0; row < PANEL_RINGS; row++) {
    for (let column = 0; column < PANELS_AROUND; column++) {
      const shade = 238 + Math.round(random() * 14);
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.fillRect(column * width, row * height, width, height);
    }
  }
  context.strokeStyle = 'rgba(70,76,82,0.75)';
  context.lineWidth = 1.5;
  for (let row = 0; row <= PANEL_RINGS; row++) context.strokeRect(-2, row * height, canvas.width + 4, height);
  for (let column = 0; column <= PANELS_AROUND; column++) context.strokeRect(column * width, -2, width, canvas.height + 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(8, 1);
  texture.anisotropy = 8;
  return texture;
}
let panels: THREE.CanvasTexture | null = null;
const reflectorPaint = (isMesh: boolean) => isMesh
  ? paint('#b9c0c4', { roughness: 0.4, metalness: 0.6, opacity: 0.42, bothSides: true })
  : paint('#f4f5f4', { roughness: 0.5, map: panels ??= panelTexture(), bothSides: true });

// ─── The part that tips ──────────────────────────────────────

const PROFILE_STEPS = 14;
const depthAt = (radius: number, focal: number) => (radius * radius) / (4 * focal);

interface Reflector {
  /** Height of the dish's lowest point above the axis it tips around. */
  vertex: number;
  focal: number;
}

/** Trusses that run from the hub to the rim, tied together by rings. */
function addFramework(build: Assembly, { diameter, closedBack, isSimple }: DishSpec, { vertex, focal }: Reflector): void {
  const radius = diameter / 2;
  const hub = radius * 0.16;
  const depth = diameter * 0.085; // of the trusses at the hub
  const ribs = isSimple ? 12 : 32;
  const steps = isSimple ? 3 : 6;
  const under = (r: number) => vertex + depthAt(r, focal) - depth * (1 - (r - hub) / (radius - hub)) - diameter * 0.006;
  const over = (r: number) => vertex + depthAt(r, focal) - diameter * 0.004;
  const beam = diameter * (isSimple ? 0.007 : 0.0042);
  if (closedBack) {
    const back = Array.from({ length: 9 }, (_, k) => hub + ((radius - hub) * k) / 8).map(r => [r, under(r)] as const);
    build.lathe(paint('#dfe2e2', { roughness: 0.65, bothSides: true }), [[0, under(hub)], ...back], [0, 0, 0], ribs * 2);
    ring(ribs, 1).forEach(([x, , z]) => {
      for (let k = 0; k < 8; k++) {
        const [r0, r1] = [back[k][0], back[k + 1][0]];
        build.beam(WHITE, [x * r0, under(r0), z * r0], [x * r1, under(r1), z * r1], beam * 1.4);
      }
    });
    return;
  }
  const radii = Array.from({ length: steps + 1 }, (_, k) => hub + ((radius - hub) * k) / steps);
  const spokes = ring(ribs, 1);
  spokes.forEach(([x, , z]) => {
    const at = (r: number, y: number): Point => [x * r, y, z * r];
    build.beam(WHITE, at(hub, under(hub)), at(hub, over(hub)), beam * 1.4);
    for (let k = 0; k < steps; k++) {
      const [r0, r1] = [radii[k], radii[k + 1]];
      build.beam(WHITE, at(r0, under(r0)), at(r1, under(r1)), beam * 1.3);
      build.beam(WHITE, at(r0, under(r0)), at(r1, over(r1)), beam * 0.8);
      if (k > 0) build.beam(WHITE, at(r0, under(r0)), at(r0, over(r0)), beam * 0.8);
    }
  });
  radii.slice(0, -1).forEach(r => {
    spokes.forEach(([x, , z], k) => {
      const [nx, , nz] = spokes[(k + 1) % ribs];
      build.beam(WHITE, [x * r, under(r), z * r], [nx * r, under(r), nz * r], beam);
    });
  });
}

/** Legs that hold the second mirror, or the receivers, at the focus. */
function addFocus(build: Assembly, { diameter, legs = 4, subreflector = diameter * 0.1, feedCone, isSimple }: DishSpec, { vertex, focal }: Reflector): number {
  const foot = diameter * 0.31;
  const mirrorHeight = focal * 0.93;
  const top = vertex + mirrorHeight;
  const legWidth = diameter * 0.009;
  const start = legs === 4 ? Math.PI / 4 : Math.PI / 2;
  ring(legs, 1, 0, start).forEach(([x, , z]) => {
    const [low, high]: Point[] = [[x * foot, vertex + depthAt(foot, focal), z * foot], [x * subreflector * 0.3, top + subreflector * 0.12, z * subreflector * 0.3]];
    if (isSimple) {
      build.beam(WHITE, low, high, legWidth);
      return;
    }
    // A flat lattice leg: two rails and the zigzag between them
    const [ox, oz] = [x * legWidth * 1.7, z * legWidth * 1.7];
    const outer = (p: Point): Point => [p[0] + ox, p[1], p[2] + oz];
    build.beam(WHITE, low, high, legWidth * 0.55).beam(WHITE, outer(low), outer(high), legWidth * 0.55);
    const bays = 12;
    for (let k = 0; k < bays; k++) {
      const [a, b] = [midpoint(low, high, k / bays), midpoint(low, high, (k + 1) / bays)];
      if (k % 2 === 0) build.beam(WHITE, a, outer(b), legWidth * 0.3);
      else build.beam(WHITE, outer(a), b, legWidth * 0.3);
    }
  });
  if (legs > 0) {
    const r = subreflector / 2;
    build.lathe(WHITE, [[0, 0], [r * 0.5, r * 0.09], [r, r * 0.36], [r, r * 0.5], [r * 0.35, r * 0.85], [0, r * 0.85]], [0, top, 0], isSimple ? 16 : 40);
  }
  if (feedCone) {
    const height = diameter * 0.17;
    build.tube(WHITE, [0, vertex, 0], [0, vertex + height, 0], diameter * 0.045, diameter * 0.022, 24);
  } else if (!isSimple) {
    build.tube(DARK, [0, vertex - 0.02, 0], [0, vertex + diameter * 0.006, 0], diameter * 0.036, diameter * 0.036, 24);
  }
  return top + subreflector * 0.5;
}

/** Everything that tips, pointing straight up, around the origin. Returns the height of its top. */
function buildReflector(spec: DishSpec, vertex: number): { object: THREE.Group; top: number } {
  const { diameter, focalRatio = DEFAULT_FOCAL_RATIO, isMesh = false, gearRadius, isSimple } = spec;
  const reflector: Reflector = { vertex, focal: diameter * focalRatio };
  const radius = diameter / 2;
  const build = new Assembly();
  const surface = Array.from({ length: PROFILE_STEPS + 1 }, (_, k) => (radius * k) / PROFILE_STEPS)
    .map(r => [r, vertex + depthAt(r, reflector.focal)] as const);
  build.lathe(reflectorPaint(isMesh), surface, [0, 0, 0], isSimple ? 36 : 96);
  const rim = vertex + depthAt(radius, reflector.focal);
  build.lathe(WHITE, [[radius, rim - diameter * 0.008], [radius * 1.004, rim - diameter * 0.004], [radius, rim]], [0, 0, 0], isSimple ? 36 : 96);
  addFramework(build, spec, reflector);
  const top = addFocus(build, spec, reflector);

  // The hub and its axle
  const hub = radius * 0.16;
  build.tube(WHITE, [0, -diameter * 0.01, 0], [0, vertex - diameter * 0.075, 0], hub * 0.8, hub, isSimple ? 12 : 32);
  build.tube(GREY, [-diameter * 0.17, 0, 0], [diameter * 0.17, 0, 0], diameter * 0.016, diameter * 0.016, 16);
  build.beam(WHITE, [-diameter * 0.15, 0, 0], [-hub, vertex - diameter * 0.08, 0], diameter * 0.018);
  build.beam(WHITE, [diameter * 0.15, 0, 0], [hub, vertex - diameter * 0.08, 0], diameter * 0.018);
  if (gearRadius) addGearWheel(build, gearRadius, diameter);
  return { object: build.build(), top };
}

/** Half a wheel behind the dish, with the counterweight inside it: motors on the mount push its rim. */
function addGearWheel(build: Assembly, radius: number, diameter: number): void {
  const steps = 26;
  const width = diameter * 0.012;
  const at = (k: number, r: number, x: number): Point => {
    const angle = -Math.PI * 0.02 - (k / steps) * Math.PI * 0.96;
    return [x, Math.sin(angle) * r, Math.cos(angle) * r];
  };
  for (const x of [-diameter * 0.02, diameter * 0.02]) {
    for (let k = 0; k < steps; k++) {
      build.beam(WHITE, at(k, radius, x), at(k + 1, radius, x), width);
      if (k % 3 === 1) build.beam(WHITE, [x, 0, 0], at(k, radius, x), width * 0.7);
    }
  }
  build.box(GREY, [0, -radius * 0.72, 0], [diameter * 0.1, radius * 0.26, radius * 0.5]);
}

// ─── Mounts ──────────────────────────────────────────────────

/** The turning part of a mount, and what stays put under it. */
interface Mount {
  turning: Assembly;
  fixed: Assembly;
}

function newMount(): Mount {
  return { turning: new Assembly(), fixed: new Assembly() };
}

/** An open steel frame on wheels: a square base and an A-frame under each bearing. */
function alidade({ diameter, track = diameter * 0.58 }: DishSpec, axis: number, base = 0): Mount {
  const mount = newMount();
  const { turning, fixed } = mount;
  const half = (track / 2) * Math.SQRT1_2;
  const bearing = diameter * 0.17;
  const middle = base + (axis - base) * 0.46;
  const beam = diameter * 0.013;
  const low = base + diameter * 0.035;
  if (base === 0) {
    fixed.lathe(CONCRETE, [[track / 2 - diameter * 0.03, 0], [track / 2 - diameter * 0.03, 0.9], [track / 2 + diameter * 0.03, 0.9], [track / 2 + diameter * 0.03, 0]], [0, 0, 0], 72);
    fixed.lathe(STEEL, [[track / 2 - 0.3, 0.9], [track / 2 - 0.3, 1.1], [track / 2 + 0.3, 1.1], [track / 2 + 0.3, 0.9]], [0, 0, 0], 72);
    fixed.tube(CONCRETE, [0, -1, 0], [0, 1.4, 0], diameter * 0.11, diameter * 0.11, 32);
  }
  const corners: Point[] = [[-half, low, -half], [half, low, -half], [half, low, half], [-half, low, half]];
  const waist = half * 0.86;
  const upper: Point[] = [[-waist, middle, -waist], [waist, middle, -waist], [waist, middle, waist], [-waist, middle, waist]];
  corners.forEach((foot, k) => {
    const next = (k + 1) % 4;
    turning.beam(WHITE, foot, corners[next], beam * 1.3).beam(WHITE, upper[k], upper[next], beam);
    // Each side is braced by a pair of Vs
    const mid = midpoint(foot, corners[next]);
    turning.beam(WHITE, foot, upper[k], beam * 1.2);
    turning.beam(WHITE, mid, upper[k], beam * 0.8).beam(WHITE, mid, upper[next], beam * 0.8);
    turning.beam(WHITE, foot, corners[(k + 2) % 4], beam * 0.7);
    const heading = Math.atan2(foot[0], foot[2]);
    turning.box(DARK, [foot[0], base + diameter * 0.018, foot[2]], [diameter * 0.022, diameter * 0.034, diameter * 0.055], heading + Math.PI / 2);
  });
  for (const side of [-1, 1]) {
    const top: Point = [side * bearing, axis, 0];
    const [front, back] = side < 0 ? [upper[0], upper[3]] : [upper[1], upper[2]];
    turning.beam(WHITE, front, top, beam * 1.5).beam(WHITE, back, top, beam * 1.5);
    turning.beam(WHITE, midpoint(front, top), midpoint(back, top), beam * 0.8);
    const inner: Point = [side * waist * 0.15, middle, 0];
    turning.beam(WHITE, inner, top, beam);
    turning.tube(GREY, [side * (bearing - diameter * 0.02), axis, 0], [side * (bearing + diameter * 0.025), axis, 0], diameter * 0.026, diameter * 0.026, 20);
  }
  turning.beam(WHITE, midpoint(upper[0], upper[3]), midpoint(upper[1], upper[2]), beam);
  turning.beam(WHITE, midpoint(upper[0], upper[1]), midpoint(upper[2], upper[3]), beam);
  // Room for the drives and electronics, and the way up
  turning.box(paint('#dcdfdf'), [0, middle + diameter * 0.03, waist * 0.62], [waist * 1.2, diameter * 0.055, waist * 0.5]);
  turning.beam(GREY, [half, low, half * 0.4], [waist, middle, -waist * 0.6], beam * 0.5);
  turning.beam(GREY, [half * 1.05, low + 1.1, half * 0.4], [waist * 1.05, middle + 1.1, -waist * 0.6], beam * 0.2);
  // The tube that brings the radio waves down to the ground
  turning.tube(WHITE, [0, base + 1, 0], [0, axis - diameter * 0.05, 0], diameter * 0.036, diameter * 0.036, 20);
  return mount;
}

const DSN70 = { pedestalDiameter: 25.3, pedestalHeight: 10.37, base: 23.37 };

/** The 70 m antennas of the Deep Space Network: an A-frame that floats on oil on a concrete drum. */
function dsn70(spec: DishSpec, axis: number): Mount {
  const { pedestalDiameter, pedestalHeight, base } = DSN70;
  const mount = alidade({ ...spec, track: base * Math.SQRT2 * 0.92 }, axis, pedestalHeight);
  const { fixed } = mount;
  const r = pedestalDiameter / 2;
  fixed.tube(paint('#d9d6cd', { roughness: 0.9 }), [0, -1, 0], [0, pedestalHeight, 0], r, r, 64);
  fixed.lathe(CONCRETE, [[r, pedestalHeight - 0.9], [r + 0.9, pedestalHeight - 0.7], [r + 0.9, pedestalHeight], [0, pedestalHeight]], [0, 0, 0], 64);
  ring(20, r + 0.02, 3).forEach(([x, , z], k) => {
    for (const y of [2.6, 7]) if (k % 4 !== 0) fixed.box(DARK, [x, y, z], [1.4, 1.3, 0.16], Math.atan2(x, z));
  });
  return mount;
}

/** A building that turns on a round tower: ESA's and China's 35 m antennas. */
function rotatingHead({ diameter }: DishSpec, axis: number): Mount {
  const mount = newMount();
  const { turning, fixed } = mount;
  const waist = axis * 0.46;
  const cladding = paint('#e6e8e7', { roughness: 0.6 });
  fixed.tube(paint('#dedcd5', { roughness: 0.85 }), [0, -1, 0], [0, waist, 0], diameter * 0.17, diameter * 0.12, 40);
  fixed.box(DARK, [0, 1.3, diameter * 0.168], [1.2, 2.4, 0.3]);
  turning.tube(GREY, [0, waist, 0], [0, waist + diameter * 0.03, 0], diameter * 0.115, diameter * 0.115, 40);
  const floor = waist + diameter * 0.03;
  const room = (axis - floor) * 0.5;
  turning.box(cladding, [0, floor + room / 2, 0], [diameter * 0.36, room, diameter * 0.3]);
  for (const side of [-1, 1]) {
    const x = side * diameter * 0.155;
    turning.box(cladding, [x, floor + room + (axis - floor - room) * 0.55, 0], [diameter * 0.05, (axis - floor - room) * 1.1, diameter * 0.17]);
    turning.tube(GREY, [x - side * diameter * 0.04, axis, 0], [x + side * diameter * 0.045, axis, 0], diameter * 0.03, diameter * 0.03, 20);
    for (let k = 0; k < 3; k++) turning.box(DARK, [side * diameter * 0.181, floor + room * 0.6, (k - 1) * diameter * 0.08], [0.1, room * 0.16, diameter * 0.035]);
  }
  return mount;
}

/** A fixed column that widens at the foot, with a turning head and two arms. */
function pedestal({ diameter, isSimple }: DishSpec, axis: number): Mount {
  const mount = newMount();
  const { turning, fixed } = mount;
  const r = diameter * 0.075;
  const neck = axis - diameter * 0.17;
  const segments = isSimple ? 14 : 32;
  fixed.lathe(WHITE, [[r * 1.7, -1], [r * 1.7, neck * 0.08], [r, neck * 0.3], [r, neck]], [0, 0, 0], segments);
  fixed.lathe(CONCRETE, [[0, 0.3], [r * 2.6, 0.3], [r * 2.6, -1]].reverse() as [number, number][], [0, 0, 0], segments);
  turning.tube(WHITE, [0, neck, 0], [0, neck + diameter * 0.05, 0], r * 1.25, r * 1.25, segments);
  for (const side of [-1, 1]) {
    turning.beam(WHITE, [side * r, neck + diameter * 0.04, 0], [side * diameter * 0.12, axis, 0], diameter * 0.045);
  }
  return mount;
}

/** The 1960s 26 m antennas: a tall lattice tower with two crossed axles on top. */
function xyTower({ diameter }: DishSpec, axis: number): Mount {
  const mount = newMount();
  const top = axis * 0.72;
  mount.fixed.lattice(WHITE, [0, 0, 0], top, diameter * 0.62, diameter * 0.2, 4, diameter * 0.018);
  mount.fixed.box(CONCRETE, [0, 0.2, 0], [diameter * 0.72, 0.8, diameter * 0.72]);
  mount.turning.box(WHITE, [0, top + diameter * 0.02, 0], [diameter * 0.24, diameter * 0.04, diameter * 0.24]);
  for (const side of [-1, 1]) {
    mount.turning.beam(WHITE, [side * diameter * 0.11, top, diameter * 0.08], [side * diameter * 0.15, axis, 0], diameter * 0.022);
    mount.turning.beam(WHITE, [side * diameter * 0.11, top, -diameter * 0.08], [side * diameter * 0.15, axis, 0], diameter * 0.022);
  }
  return mount;
}

/** Parkes: a turret on a three-storey round tower with windows. */
function roundTower({ diameter, towerHeight = 10.7 }: DishSpec, axis: number): Mount {
  const mount = newMount();
  const r = diameter * 0.095;
  mount.fixed.tube(paint('#e4e0d6', { roughness: 0.9 }), [0, -1, 0], [0, towerHeight, 0], r, r, 40);
  ring(14, r + 0.02).forEach(([x, , z]) => {
    for (const y of [2.2, 5.6, 9]) mount.fixed.box(DARK, [x, y, z], [1.5, 1.4, 0.14], Math.atan2(x, z));
  });
  mount.turning.tube(GREY, [0, towerHeight, 0], [0, towerHeight + 1.2, 0], r * 1.05, r * 1.05, 40);
  mount.turning.tube(WHITE, [0, towerHeight + 1.2, 0], [0, axis - diameter * 0.03, 0], r * 0.95, r * 0.7, 32);
  for (const side of [-1, 1]) mount.turning.box(WHITE, [side * diameter * 0.11, axis - diameter * 0.03, 0], [diameter * 0.05, diameter * 0.1, diameter * 0.12]);
  // The counterweight that balances the dish behind its axle
  mount.turning.box(GREY, [0, axis - diameter * 0.06, diameter * 0.11], [diameter * 0.1, diameter * 0.07, diameter * 0.06]);
  return mount;
}

/** A boxy fork on three feet: the antennas of the VLA and ALMA, made to be carried around. */
function yoke({ diameter }: DishSpec, axis: number): Mount {
  const mount = newMount();
  const { turning, fixed } = mount;
  const deck = axis * 0.42;
  const feet = ring(3, diameter * 0.22, 0.6, Math.PI / 2);
  feet.forEach((foot, k) => {
    fixed.tube(CONCRETE, [foot[0], -0.6, foot[2]], [foot[0], 0.6, foot[2]], diameter * 0.04, diameter * 0.04, 12);
    fixed.beam(WHITE, foot, feet[(k + 1) % 3], diameter * 0.03);
    fixed.beam(WHITE, foot, [0, deck, 0], diameter * 0.05);
  });
  fixed.tube(WHITE, [0, 0.6, 0], [0, deck, 0], diameter * 0.085, diameter * 0.075, 20);
  turning.box(WHITE, [0, deck + diameter * 0.025, 0], [diameter * 0.32, diameter * 0.06, diameter * 0.2]);
  for (const side of [-1, 1]) {
    turning.box(WHITE, [side * diameter * 0.145, (deck + axis) / 2 + diameter * 0.03, 0], [diameter * 0.045, axis - deck, diameter * 0.12]);
  }
  turning.box(paint('#d6dadb'), [0, deck + diameter * 0.1, diameter * 0.13], [diameter * 0.2, diameter * 0.1, diameter * 0.1]);
  return mount;
}

const MOUNTS: Record<Exclude<MountKind, 'offset'>, (spec: DishSpec, axis: number) => Mount> = {
  alidade, dsn70, head: rotatingHead, pedestal, xy: xyTower, tower: roundTower, yoke,
};

// ─── Offset dishes: MeerKAT, SKA, Allen ──────────────────────

/** Nothing stands in front of the dish: the second mirror hangs off its lower edge. */
function buildOffsetDish({ diameter, subreflector = diameter * 0.28, overallHeight = diameter * 1.42, axisHeight = diameter * 0.6 }: DishSpec): SteerableModel {
  const vertex = diameter * 0.12;
  const focal = diameter * 0.55;
  const tilting = new Assembly();
  const surface = Array.from({ length: PROFILE_STEPS + 1 }, (_, k) => (diameter / 2) * (k / PROFILE_STEPS)).map(r => [r, vertex + depthAt(r, focal)] as const);
  tilting.lathe(reflectorPaint(false), surface, [0, 0, 0], 40);
  addFramework(tilting, { mount: 'offset', diameter, isSimple: true }, { vertex, focal });
  const edge: Point = [0, vertex + depthAt(diameter / 2, focal), diameter * 0.5];
  const second: Point = [0, vertex + diameter * 0.52, diameter * 0.56];
  for (const x of [-diameter * 0.1, diameter * 0.1]) {
    tilting.beam(WHITE, [x, edge[1] - diameter * 0.04, edge[2]], [x, second[1], second[2] + subreflector * 0.35], diameter * 0.022);
    tilting.beam(WHITE, [x, vertex - diameter * 0.05, diameter * 0.2], [x, edge[1] - diameter * 0.04, edge[2]], diameter * 0.026);
  }
  const r = subreflector / 2;
  tilting.add(WHITE, new THREE.SphereGeometry(r * 1.25, 24, 10, 0, 2 * Math.PI, 0, 0.92),
    new THREE.Matrix4().makeRotationX(-0.75).setPosition(second[0], second[1] - r * 0.55, second[2] + r * 0.4));
  tilting.box(GREY, [0, vertex + diameter * 0.12, diameter * 0.5], [diameter * 0.13, diameter * 0.1, diameter * 0.1]);
  const mount = pedestal({ mount: 'pedestal', diameter, isSimple: true }, axisHeight);
  return assemble(tilting.build(), mount, axisHeight, overallHeight, diameter / 2);
}

// ─── Putting it together ─────────────────────────────────────

function assemble(reflector: THREE.Group, { turning, fixed }: Mount, axis: number, height: number, radius: number): SteerableModel {
  const object = new THREE.Group();
  const head = new THREE.Group();
  reflector.position.y = axis;
  head.add(turning.build(), reflector);
  object.add(fixed.build(), head);
  const model: SteerableModel = {
    object, height, radius,
    aim(azimuth, elevation) {
      head.rotation.y = -azimuth;
      reflector.rotation.x = elevation - Math.PI / 2;
    },
  };
  model.aim(0, Math.PI / 2);
  return model;
}

/** The axis must sit high enough for the rim to clear the ground when the dish looks at the horizon. */
const axisShare: Record<Exclude<MountKind, 'offset'>, number> = {
  alidade: 0.58, dsn70: 0.483, head: 0.6, pedestal: 0.66, xy: 0.7, tower: 0.34, yoke: 0.56,
};

export function buildDish(spec: DishSpec): SteerableModel {
  if (spec.mount === 'offset') return buildOffsetDish(spec);
  const { mount, diameter, overallHeight } = spec;
  const axis = spec.axisHeight ?? diameter * axisShare[mount];
  const focal = diameter * (spec.focalRatio ?? DEFAULT_FOCAL_RATIO);
  // The published total height tells how far above the axis the dish sits
  const spare = overallHeight ? overallHeight - axis - focal * 0.93 - (spec.subreflector ?? diameter * 0.1) * 0.5 : diameter * 0.12;
  const vertex = Math.min(diameter * 0.17, Math.max(diameter * 0.1, spare));
  const { object, top } = buildReflector(spec, vertex);
  return assemble(object, MOUNTS[mount](spec, axis), axis, axis + top, diameter / 2);
}
