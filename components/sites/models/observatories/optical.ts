/**
 * optical.ts
 *
 * The telescopes inside the domes: an open tube of struts with its mirrors,
 * on a fork that turns and tips, or on a mount whose axis points to the
 * celestial pole. Mirrors have their published diameter and curve; the
 * steelwork follows photos.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit } from '../kit';
import { steerable, type SteerableModel } from '../steerable';
import { BLACK, DARK_GREY, GALVANISED, LIGHT_GREY, matt, WHITE, type Surface } from '../surfaces';
import { addRing, circle } from './dome-parts';

export const MIRROR: Surface = { material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 1, envMapIntensity: 1.3 }), color: new THREE.Color('#e6edf0') };
const FLOOR = matt('#6d7072');

export interface HexagonalSegments {
  /** Rings of segments round the middle. */
  rings: number;
  /** Rings left out in the middle: 1 leaves out only the central segment. */
  open: number;
  /** From one flat side to the other, gap included, metres. */
  pitch: number;
}

export interface TubeShape {
  /** Diameter of the primary mirror. */
  mirror: number;
  /** Its focal length. */
  focal: number;
  /** The secondary mirror and its distance from the primary; without one, the cage at the prime focus. */
  secondary: number;
  top: number;
  /** Height of the axle above the middle of the mirror. */
  axle: number;
  segments?: HexagonalSegments;
  /** Radius and height of the frame at the axle. */
  frame?: number;
  frameHeight?: number;
  steel?: Surface;
  middle?: Surface;
  cell?: Surface;
  /** A closed tube instead of struts. */
  tube?: Surface;
}

/** Hexagons on a paraboloid, with the gaps between them. */
export function addSegments(kit: Kit, { mirror, focal, axle, segments }: Pick<TubeShape, 'mirror' | 'focal' | 'axle'> & { segments: HexagonalSegments }): void {
  const { rings, open, pitch } = segments;
  const corner = (pitch - Math.max(0.012, pitch * 0.012)) / Math.sqrt(3);
  const lift = (x: number, z: number): Point => [x, (x * x + z * z) / (4 * focal) - axle, z];
  for (let q = -rings; q <= rings; q++) {
    for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, rings - q); r++) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) < open) continue;
      const [x, z] = [pitch * (q + r / 2), pitch * r * Math.sqrt(0.75)];
      if (Math.hypot(x, z) > mirror * 0.62) continue;
      const corners = Array.from({ length: 6 }, (_, k) => {
        const angle = -((k + 0.5) / 6) * 2 * Math.PI;
        return lift(x + Math.cos(angle) * corner, z + Math.sin(angle) * corner);
      });
      const middle = lift(x, z);
      corners.forEach((p, k) => kit.triangle(MIRROR, middle, p, corners[(k + 1) % 6]));
    }
  }
}

/** The tube as it points straight up, with the axle at the origin. */
export function addOpticalTube(kit: Kit, shape: TubeShape): void {
  const { mirror, focal, secondary, top, axle, segments, steel = WHITE, middle = steel, cell = LIGHT_GREY, tube } = shape;
  const radius = mirror / 2;
  const { frame = radius * 1.18, frameHeight = mirror * 0.16 } = shape;
  const gauge = mirror * 0.014 + 0.05;
  const depthAt = (r: number) => (r * r) / (4 * focal) - axle;
  // The mirror in its cell
  if (segments) {
    addSegments(kit, { ...shape, segments });
    kit.shell(BLACK, [[radius * 1.02, depthAt(radius) - 0.25], [radius * 0.5, depthAt(radius * 0.5) - 0.25], [0.02, -axle - 0.25]].map(([r, y]) => [r, y] as const), { sides: 48 });
  } else {
    const rings = 10;
    const hole = mirror * 0.06;
    kit.shell(MIRROR, Array.from({ length: rings + 1 }, (_, k) => {
      const r = radius + (hole - radius) * (k / rings);
      return [r, depthAt(r)] as const;
    }), { sides: 72 });
    kit.pipe(BLACK, [0, -axle - 0.1, 0], [0, -axle + mirror * 0.16, 0], hole, { sides: 24 });
  }
  const floor = -axle - mirror * 0.13;
  addRing(kit, cell, [radius * 1.01, radius * 1.09], [floor, depthAt(radius) + mirror * 0.02]);
  kit.disc(cell, [0, floor, 0], [0, -1, 0], radius * 1.09, 48);
  for (let k = 0; k < 12; k++) {
    kit.at([0, 0, 0], (k / 12) * 2 * Math.PI, () => kit.bar(cell, [mirror * 0.1, floor - mirror * 0.02, 0], [radius * 1.06, floor - mirror * 0.02, 0], 0.1, mirror * 0.05));
  }
  kit.pipe(DARK_GREY, [0, floor - mirror * 0.16, 0], [0, floor, 0], mirror * 0.13, { sides: 24, isCapped: true });
  // Frame at the axle, struts to both ends
  addRing(kit, middle, [frame, frame * 1.08], [-frameHeight / 2, frameHeight / 2], 24);
  const head = top - axle;
  const crown = radius * 1.12;
  const joints = (r: number, y: number, start: number) => circle(4, r, y, start);
  const [high, low] = [joints(frame * 1.04, frameHeight / 2, Math.PI / 4), joints(frame * 1.04, -frameHeight / 2, Math.PI / 4)];
  const [upper, lower] = [joints(crown, head - mirror * 0.03, 0), joints(radius * 1.05, floor + mirror * 0.05, 0)];
  if (tube) {
    kit.shell(tube, [[radius * 1.1, floor], [radius * 1.1, head]], { sides: 40 }).shell(BLACK, [[radius * 1.07, floor], [radius * 1.07, head]], { sides: 40, isInside: true });
    for (const share of [0.35, 0.7, 0.95]) addRing(kit, tube, [radius * 1.08, radius * 1.2], [floor + (head - floor) * share - 0.08, floor + (head - floor) * share + 0.08], 40);
  }
  for (let k = 0; k < 4 && !tube; k++) {
    for (const [ends, starts, width] of [[upper, high, gauge], [lower, low, gauge]] as const) {
      kit.pipe(steel, starts[k], ends[k], width, { sides: 12 });
      kit.pipe(steel, starts[k], ends[(k + 1) % 4], width, { sides: 12 });
    }
  }
  // Top ring, thin vanes and the secondary mirror
  addRing(kit, steel, [crown * 0.97, crown * 1.04], [head - mirror * 0.05, head + mirror * 0.03], 48);
  const hub = Math.max(secondary * 0.6, mirror * 0.05);
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + (k / 4) * 2 * Math.PI;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    kit.bar(steel, [c * hub, head, s * hub], [c * crown, head, s * crown], 0.05, mirror * 0.045);
  }
  kit.pipe(DARK_GREY, [0, head - mirror * 0.02, 0], [0, head + mirror * 0.14, 0], hub, { sides: 24, isCapped: true });
  kit.disc(MIRROR, [0, head - mirror * 0.025, 0], [0, -1, 0], secondary / 2, 32);
}

export interface ForkShape {
  /** Heights above the ground. */
  floor: number;
  axis: number;
  /** Half the distance between the arms. */
  arm: number;
  /** Radius of the round track the fork turns on. */
  track: number;
  /** Platforms for instruments beside the axle: their length outwards. */
  platform?: number;
  steel?: Surface;
  arms?: Surface;
}

function addInstrument(kit: Kit, [x, y, z]: Point, size: number): void {
  kit.pipe(LIGHT_GREY, [x - size * 0.3, y, z], [x + size * 0.45, y, z], size * 0.42, { sides: 24, isCapped: true });
  kit.box(GALVANISED, [x + size * 0.1, y - size * 0.55, z], [size * 0.9, size * 0.4, size * 0.8]);
}

/** A telescope that turns about the vertical and tips between two arms. */
export function altAzimuth(tube: TubeShape, { floor, axis, arm, track, platform = 0, steel = WHITE, arms = steel }: ForkShape): SteerableModel {
  const [fixed, turning, tipping] = [new Kit(), new Kit(), new Kit()];
  addRing(fixed, LIGHT_GREY, [track * 0.94, track * 1.04], [floor, floor + 0.5]);
  const base = floor + 0.5;
  const size = tube.mirror;
  addRing(turning, steel, [track * 0.78, track * 1.02], [base + 0.05, base + size * 0.12]);
  turning.box(steel, [0, base + size * 0.1, 0], [arm * 2 + size * 0.24, size * 0.14, size * 0.32]);
  for (const side of [-1, 1]) {
    const x = side * arm;
    // An arm that narrows from the track to the bearing, stiffened by slanting struts
    turning.truss(arms, [x, base + size * 0.1, 0], [x, axis - size * 0.1, 0], { width: size * 0.22, depth: size * 0.75, endDepth: size * 0.3, endWidth: size * 0.22, bays: 3, chord: size * 0.03, up: [0, 0, 1], isCrossed: true });
    turning.box(arms, [x, (base + axis) / 2, 0], [size * 0.1, axis - base - size * 0.1, size * 0.24]);
    turning.pipe(LIGHT_GREY, [side * (arm - size * 0.14), axis, 0], [side * (arm + size * 0.16), axis, 0], size * 0.13, { sides: 28, isCapped: true });
    tipping.pipe(tube.middle ?? steel, [side * (tube.frame ?? size * 0.59), 0, 0], [side * (arm - size * 0.12), 0, 0], size * 0.09, { sides: 20 });
    if (!platform) continue;
    const y = axis - size * 0.22;
    const [near, far] = [arm + size * 0.14, arm + size * 0.14 + platform];
    const [west, east] = side > 0 ? [near, far] : [-far, -near];
    const half = size * 0.34;
    turning.deck(GALVANISED, GALVANISED, [[west, half], [east, half], [east, -half], [west, -half]], y, { rails: side > 0 ? [0, 1, 2] : [0, 2, 3] });
    for (const z of [-half * 0.8, half * 0.8]) turning.bar(arms, [side * far * 0.98, y - 0.15, z], [side * track * 0.95, base + size * 0.14, z * 0.6], size * 0.03);
    addInstrument(turning, [side * (near + platform * 0.45), axis, 0], size * 0.26);
  }
  addOpticalTube(tipping, tube);
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: tipping.build(), axis, height: axis + tube.top - tube.axle, radius: track });
}

export interface PolarShape {
  latitude: number;
  floor: number;
  /** Height at which the two axes cross. */
  axis: number;
  /** How the end near the pole is carried: on a great open wheel, in a closed frame with a bearing, or not at all. */
  kind: 'horseshoe' | 'frame' | 'fork';
  /** Radius of the wheel, or half the width of the frame. */
  width: number;
  /** From the crossing of the axes to the bearings: towards the pole, and away from it. */
  reach: readonly [number, number];
  steel?: Surface;
  wheel?: Surface;
}

/** The yoke, with the pole along +y and the meridian along +z. */
function addYoke(kit: Kit, size: number, { kind, width, reach: [north, south], steel = WHITE, wheel = steel }: PolarShape): void {
  const half = kind === 'horseshoe' ? size * 0.78 : width;
  const beam = size * 0.17;
  for (const side of [-1, 1]) {
    kit.pipe(steel, [side * half, -south * 0.72, 0], [side * half, north, 0], beam, { sides: 20, isCapped: true });
    kit.pipe(LIGHT_GREY, [side * (half - beam * 1.25), 0, 0], [side * (half + beam * 1.35), 0, 0], beam * 0.8, { sides: 24, isCapped: true });
    kit.bar(steel, [side * half, -south * 0.72, 0], [0, -south * 0.95, 0], beam * 1.6);
  }
  kit.bar(steel, [-half, -south * 0.72, 0], [half, -south * 0.72, 0], beam * 1.7);
  kit.pipe(LIGHT_GREY, [0, -south * 1.04, 0], [0, -south * 0.7, 0], beam * 1.15, { sides: 24, isCapped: true });
  if (kind === 'fork') return;
  if (kind === 'frame') {
    kit.bar(steel, [-half, north, 0], [half, north, 0], beam * 1.8);
    kit.pipe(LIGHT_GREY, [0, north, 0], [0, north * 1.14, 0], beam * 1.1, { sides: 24, isCapped: true });
    return;
  }
  // The great wheel is open towards the meridian, so that the tube can look at the pole
  const gap = 0.66;
  const start = Math.PI / 2 + gap;
  const sweep = 2 * Math.PI - 2 * gap;
  const thick = size * 0.24;
  const inner = Math.min(width * 0.7, size * 0.82);
  const shape = { sides: 64, start, sweep, centre: [0, north, 0] as Point };
  kit.shell(wheel, [[width, -thick / 2], [width, thick / 2], [inner, thick / 2], [inner, -thick / 2], [width, -thick / 2]], shape);
  for (const angle of [start, start + sweep]) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    kit.bar(wheel, [c * inner, north, s * inner], [c * width, north, s * width], 0.12, thick);
  }
}

/** Piers under the two bearings, in the upright frame of the building; `side` is where the pole is, -1 for north. */
function addPiers(kit: Kit, size: number, { latitude, floor, axis, kind, width, reach: [north, south], steel = WHITE }: PolarShape, side: number): void {
  const [c, s] = [Math.cos(Math.abs(latitude)), Math.sin(Math.abs(latitude))];
  const pole: Point = [0, axis + north * s, side * north * c];
  const heel: Point = [0, axis - south * s, -side * south * c];
  const foot = size * 0.5;
  kit.bar(steel, [0, floor, heel[2]], [0, heel[1] - size * 0.16, heel[2]], foot * 1.5, foot * 1.1, { up: [0, 0, 1] });
  kit.box(LIGHT_GREY, [0, heel[1], heel[2]], [size * 0.55, size * 0.34, size * 0.4]);
  if (kind === 'fork') return;
  if (kind === 'frame') {
    kit.bar(steel, [0, floor, pole[2]], [0, pole[1] - size * 0.16, pole[2]], foot * 1.4, foot, { up: [0, 0, 1] });
    return;
  }
  // The wheel floats on two pads, 40 degrees to either side of its lowest point
  for (const hand of [-1, 1]) {
    const angle = hand * 0.7;
    const down = -Math.cos(angle) * width;
    const pad: Point = [Math.sin(angle) * width, pole[1] + down * c, pole[2] - side * down * s];
    kit.box(LIGHT_GREY, pad, [size * 0.3, size * 0.22, size * 0.4]);
    kit.bar(steel, [pad[0] * 1.1, floor, pad[2]], pad, foot, foot * 0.9, { up: [0, 0, 1] });
  }
  kit.bar(steel, [-width * 0.72, floor + size * 0.14, pole[2] + side * width * 0.76 * s], [width * 0.72, floor + size * 0.14, pole[2] + side * width * 0.76 * s], foot, size * 0.28);
}

/** A telescope on an axis parallel to the Earth's. */
export function equatorial(tube: TubeShape, shape: PolarShape): SteerableModel {
  const { latitude, axis } = shape;
  const [fixed, yoke, tipping] = [new Kit(), new Kit(), new Kit()];
  const side = latitude < 0 ? 1 : -1;
  addPiers(fixed, tube.mirror, shape, side);
  addYoke(yoke, tube.mirror, shape);
  addOpticalTube(tipping, tube);
  const reach = (shape.kind === 'horseshoe' ? tube.mirror * 0.78 : shape.width) - tube.mirror * 0.17;
  for (const hand of [-1, 1]) tipping.pipe(LIGHT_GREY, [hand * tube.mirror * 0.6, 0, 0], [hand * reach, 0, 0], tube.mirror * 0.1, { sides: 20 });

  // +y of this frame points to the pole, +z to the meridian
  const pole = new THREE.Group();
  pole.rotation.set(side * (Math.PI / 2 - Math.abs(latitude)), side > 0 ? Math.PI : 0, 0, 'XYZ');
  pole.position.y = axis;
  const [hours, declination] = [new THREE.Group(), tipping.build()];
  hours.add(yoke.build(), declination);
  pole.add(hours);
  const object = new THREE.Group();
  object.add(fixed.build(), pole);
  const toPole = new THREE.Quaternion().setFromEuler(pole.rotation).invert();
  const direction = new THREE.Vector3();
  const model: SteerableModel = {
    object, height: axis + tube.top - tube.axle, radius: shape.reach[0],
    aim(azimuth, elevation) {
      const flat = Math.cos(elevation);
      direction.set(Math.sin(azimuth) * flat, Math.sin(elevation), -Math.cos(azimuth) * flat).applyQuaternion(toPole);
      hours.rotation.y = Math.atan2(direction.x, direction.z);
      declination.rotation.x = Math.acos(Math.max(-1, Math.min(1, direction.y)));
    },
  };
  model.aim(0, Math.PI / 2);
  return model;
}

/** The floor that the telescope stands on, seen through the open dome. */
export const addFloor = (kit: Kit, radius: number, y: number): void => { kit.disc(FLOOR, [0, y, 0], [0, 1, 0], radius, 48); };
