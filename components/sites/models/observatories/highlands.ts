/**
 * highlands.ts
 *
 * Telescopes in buildings of their own kind: the Large Binocular Telescope,
 * the 2.2-metre telescope on Maunakea and the one at Devasthal. The first two
 * were measured in USGS laser scans of 2016 and 2017.
 */

import type { Point } from '../assembly';
import { Kit } from '../kit';
import { polygon, rectangle } from '../mounts';
import { steerable, type SteerableModel } from '../steerable';
import { CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, matt, OFF_WHITE, painted, sheeted, WHITE } from '../surfaces';
import { addProfile, addRing, addWalkway, circle, goredSkin, type Slit } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, addOpticalTube, altAzimuth, equatorial } from './optical';
import { addRoundDome, DOOR, INTO_GROUND } from './round-dome';
import { addSlitHall, addWalls } from './slit-hall';

const DEGREE = Math.PI / 180;

// ─── Large Binocular Telescope ───────────────────────────────

function lbtTelescope(mirror: number, floor: number, axis: number): SteerableModel {
  const [fixed, turning, tipping] = [new Kit(), new Kit(), new Kit()];
  const red = painted('#b3261c');
  const apart = 7.2;
  addRing(fixed, LIGHT_GREY, [6, 7], [floor, floor + 0.8]);
  turning.box(red, [0, floor + 1.4, 0], [11.6, 1.2, 11]);
  // Two great C-shaped rings, ten metres apart, roll on the frame below
  for (const x of [-5, 5]) {
    for (const z of [-3.6, 3.6]) turning.box(red, [x, floor + 3, z], [1.5, 2.2, 2]);
    tipping.at([x, 0, 0], 0, () => {
      const steps = 30;
      const at = (k: number, r: number): Point => {
        const angle = -0.35 - ((Math.PI + 0.1) * 1.2 * k) / steps + 0.35;
        return [0, Math.sin(angle) * r, Math.cos(angle) * r];
      };
      for (let k = 0; k < steps; k++) tipping.bar(red, at(k, 6), at(k + 1, 6), 0.9, 1.7, { up: at(k, 1), isOpen: true });
    });
  }
  tipping.bar(red, [-11.4, 1.4, 1.8], [11.4, 1.4, 1.8], 1.1).bar(red, [-11.4, 1.4, -1.8], [11.4, 1.4, -1.8], 1.1);
  for (const side of [-1, 1]) {
    tipping.at([side * apart, 0, 0], 0, kit => addOpticalTube(kit, { mirror, focal: 9.6, secondary: 0.91, top: 10.6, axle: 2.8, frame: mirror * 0.54, frameHeight: 0.9, steel: red, middle: red, cell: painted('#c9cdcf') }));
  }
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: tipping.build(), axis, height: axis + 8, radius: 12 });
}

export function lbt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter: depth, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const width = 31.3;
  const [base, sill] = [height - 34.6, 22];
  const top = height - 0.9;
  const white = sheeted('#eceae4', { width: 1.2, height: 12.6, rib: 0.4, ribDepth: 0.2, seam: 0.05, roughness: 0.48, dirt: 0.25 });
  const green = sheeted('#7b978d', { width: 0.8, height: 6.2, rib: 0.27, ribDepth: 0.4, dirt: 0.35 });
  const lining = matt('#b6b8b6');
  // Green building: a round part of flat sides and an annex to the south-east
  fixed.prism(green, polygon(16, 19.2, Math.PI / 16), INTO_GROUND, base - 0.3, LIGHT_GREY);
  addRing(fixed, LIGHT_GREY, [18.4, 19.5], [base - 0.4, base], 16);
  fixed.prism(green, [[7.7, 17.8], [24.7, 27.8], [38.7, 4.8], [21.7, -5.2]], INTO_GROUND, 15, LIGHT_GREY);
  circle(16, 18.85, 3.2, Math.PI / 8).forEach(([x, y, z], k) => { if (k % 2) fixed.window(OFF_WHITE, [x, y, z], [x / 18.85, 0, z / 18.85], 1.4, 1.2); });
  addFloor(fixed, 18, base + 0.1);
  // Narrow lower block with air ducts on both sides, then the hall
  const [half, front] = [width / 2, -depth / 2];
  turning.prism(white, rectangle(27.4, depth - 4, [0, 0.6]), base + 0.2, sill - 1.1, null);
  turning.underside(LIGHT_GREY, rectangle(width, depth), sill - 1.1);
  for (const side of [-1, 1]) {
    for (const z of [-0.3, 0.3]) turning.pipe(LIGHT_GREY, [side * 13.6, sill - 3, z * depth], [side * 18.4, sill - 3, z * depth], 1.5, { sides: 24, endRadius: 2.1 });
  }
  const opening = 10.8;
  const pier = 1.8;
  addWalls(turning, white, [[-half, front], [-half, -front], [half, -front], [half, front]], sill - 1.1, top);
  addWalls(opened, lining, [[half - 0.4, front], [half - 0.4, -front - 0.4], [-half + 0.4, -front - 0.4], [-half + 0.4, front]], sill, top - 0.4);
  turning.plate(LIGHT_GREY, rectangle(width, depth), sill - 1);
  const outer = pier + opening;
  for (const side of [-1, 1]) {
    const x = side * (half + outer) / 2;
    addWalls(turning, white, side > 0 ? [[half, front], [outer, front]] : [[-outer, front], [-half, front]], sill - 1.1, top);
    turning.plate(LIGHT_GREY, rectangle(half - outer, depth, [x, 0]), top);
    // The roof opens above the mirrors
    turning.plate(LIGHT_GREY, rectangle(opening, depth * 0.3, [side * (pier + opening / 2), depth * 0.35]), top);
  }
  turning.box(white, [0, (sill + height) / 2 - 0.3, front + 1.2], [pier * 2, height - sill + 1.6, 2.8]);
  turning.box(LIGHT_GREY, [0, top - 0.3, 0], [pier * 2, 1.4, depth]);
  turning.railing(GALVANISED, [[-half + 0.3, top, -front - 0.3], [half - 0.3, top, -front - 0.3]]);
  opened.truss(painted('#a8642a'), [-half + 1, top - 5.4, depth * 0.32], [half - 1, top - 5.4, depth * 0.32], { width: 1.2, depth: 1.8, bays: 14, chord: 0.22 });
  // Rails that stick out at both sides, with their braces, and slots for the wind in the side walls
  const leaf = opening + 2.2;
  const rail = half + 11.5;
  for (const side of [-1, 1]) {
    turning.bar(LIGHT_GREY, [side * outer, top - 1.2, front + 0.5], [side * rail, top - 1.2, front + 0.5], 0.8, 0.7);
    turning.bar(LIGHT_GREY, [side * (rail - 0.6), top - 1.3, front + 0.5], [side * half, top - 7.5, front + 0.7], 0.34);
    turning.bar(LIGHT_GREY, [side * (rail - 0.6), top - 1.3, front + 0.5], [side * half, top - 1.3, front + 9], 0.34);
    for (const z of [-0.12, 0.2]) for (const y of [sill + 5.5, sill + 13, sill + 20.5]) turning.louvres(LIGHT_GREY, DARK_GREY, [side * half, y, z * depth], [side, 0, 0], 2, 5.4, 12);
  }
  for (const [kit, offset] of [[shut, 0], [opened, leaf - 1.5]] as const) {
    for (const side of [-1, 1]) {
      const x = side * (pier + leaf / 2 + offset);
      kit.box(white, [x, (sill - 0.8 + height) / 2, front - 0.9], [leaf, height - sill + 0.8, 1.5]);
      kit.box(white, [x, height - 0.5, -depth * 0.18], [leaf, 1, depth * 0.66]);
    }
  }
  const model = enclosure(parts, sizes, () => lbtTelescope(mirror, sill - 0.9, base + 11.8));
  return model;
}

// ─── University of Hawaii 2.2-metre telescope ────────────────

export function uh88(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, shut, opened } = parts;
  const radius = diameter / 2;
  const middle = height - radius;
  const [gallery, lip] = [7.9, 10.5];
  const slit: Slit = { width: 4.6, from: 8, to: 106 };
  const white = goredSkin('#eceded', radius, 36, { height: 3, seam: 0.03, dirt: 0.5 });
  const wall = sheeted('#e4e6e3', { width: 1.2, height: 5, rib: 0.3, ribDepth: 0.35, dirt: 0.45 });
  const brown = painted('#8b5b4b');
  addRoundDome(parts, { radius, middle, foot: lip + 0.3, slit, skin: white });
  // Shutters that follow the ball and end in a square box, level on top, that stands out in front
  const ball = (degrees: number, r: number) => [-Math.cos(degrees * DEGREE) * r, middle + Math.sin(degrees * DEGREE) * r] as const;
  const roof = middle + radius + 0.6;
  const outline = [ball(106, radius + 0.05), [2.9, roof], [-13.4, roof], [-14, roof - 0.7], [-14, roof - 3.9], [-12.4, roof - 5.6], ...[24, 14, 4].map(degrees => ball(degrees, radius + 1.2)),
    ...[4, 20, 34, 48, 62, 76, 90].map(degrees => ball(degrees, radius + 0.05))] as const;
  const leaf = slit.width / 2 + 0.7;
  for (const [kit, offset] of [[shut, 0.02], [opened, slit.width / 2 + 0.1]] as const) {
    for (const side of [-1, 1]) addProfile(kit, WHITE, outline, side > 0 ? [offset, offset + leaf] : [-offset - leaf, -offset]);
  }
  // White drum with its brown gallery; the tall annex stands to the south
  const drum = radius + 0.2;
  fixed.shell(wall, [[drum, INTO_GROUND], [drum, gallery]], { sides: 72 });
  addWalkway(fixed, OFF_WHITE, brown, [drum - 0.3, radius + 1.7], gallery);
  fixed.shell(OFF_WHITE, [[drum - 0.1, gallery], [drum - 0.1, lip]], { sides: 72 });
  addRing(fixed, brown, [radius - 1, radius + 0.35], [lip, lip + 0.3], 72);
  fixed.prism(wall, rectangle(12.8, 5.2, [0.8, 11.6]), INTO_GROUND, 12.2, LIGHT_GREY);
  fixed.prism(wall, rectangle(12.8, 7.8, [0.8, 18.1]), INTO_GROUND, 10.9, LIGHT_GREY);
  fixed.prism(OFF_WHITE, rectangle(12.9, 13.1, [0.8, 15.5]), 10.5, 10.95, null);
  fixed.box(brown, [7.24, 1.8, 13], [0.14, 3.6, 4]);
  fixed.louvres(OFF_WHITE, DARK_GREY, [0.8, 5.5, 22], [0, 0, 1], 4, 7, 16);
  addFloor(fixed, drum, gallery + 0.2);
  const [orange, maroon] = [painted('#cf9a5a'), painted('#6d3d33')];
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 6.7, secondary: 0.62, top: 6, axle: 2, steel: orange, middle: orange, cell: orange, tube: orange },
    { latitude: 19.823 * DEGREE, floor: gallery + 0.2, axis: middle + 0.4, kind: 'fork', width: 1.7, reach: [1, 3.4], steel: maroon }));
}

// ─── Devasthal Optical Telescope ─────────────────────────────

export function devasthal(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror, slit = 4.2 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const silver = sheeted('#cdd3d5', { width: 1.1, height: 2, rib: 0.22, ribDepth: 0.45, metalness: 0.65, roughness: 0.36, dirt: 0.2 });
  const cream = sheeted('#e2dfd4', { width: 2.6, height: 3, seam: 0.02, roughness: 0.8, dirt: 0.5 });
  const steel = painted('#6b7780');
  const foot = height - 13;
  const eaves = height - 1.5;
  fixed.shell(cream, [[radius - 0.5, INTO_GROUND], [radius - 0.5, foot - 0.6]], { sides: 72 });
  addWalkway(fixed, CONCRETE, GALVANISED, [radius - 0.6, radius + 1], foot - 0.5);
  // Twelve boxes with fans draw the warm air out of the building
  fixed.around(12, kit => {
    kit.box(cream, [0, 12.6, radius + 0.35], [2.2, 2.4, 2]);
    kit.louvres(LIGHT_GREY, DARK_GREY, [0, 12.6, radius + 1.37], [0, 0, 1], 1.8, 2, 6);
  });
  addFloor(fixed, radius - 0.5, 11);
  fixed.door(DOOR, LIGHT_GREY, [0, 0, radius - 0.5], [0, 0, 1], 3, 3.4);
  const from = Math.asin((slit / 2 + 0.1) / radius);
  const half = Array.from({ length: 17 }, (_, k) => {
    const angle = from + ((Math.PI - 2 * from) * k) / 16;
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius] as const;
  });
  addSlitHall(parts, { half, low: foot, high: eaves, skin: silver, roof: silver, roofEnd: 4 });
  // Pitched roof over both sides, and the upright rails that carry the doors
  for (const side of [-1, 1]) {
    const edge: Point[] = half.map(([x, z]) => [side * (x + 0.12), eaves, z]);
    for (let k = 0; k + 1 < edge.length; k++) {
      const [a, b] = side > 0 ? [edge[k + 1], edge[k]] : [edge[k], edge[k + 1]];
      const [c, d]: Point[] = [[side * (slit / 2 + 0.1), height - 0.4, b[2] * 0.96], [side * (slit / 2 + 0.1), height - 0.4, a[2] * 0.96]];
      turning.facet(silver, a, b, c).facet(silver, a, c, d);
    }
    turning.truss(steel, [side * (slit + 0.3), foot + 0.2, -radius * 0.93], [side * (slit + 0.3), height, -radius * 0.93], { width: 0.7, depth: 0.7, bays: 9, chord: 0.12 });
    turning.bar(steel, [side * (slit + 0.3), height + 0.02, -radius * 0.98], [side * (slit + 0.3), height + 0.02, radius * 0.5], 0.3);
  }
  addRing(turning, LIGHT_GREY, [radius - 0.7, radius + 0.15], [foot - 0.35, foot + 0.05], 72);
  for (const [kit, offset] of [[shut, 0], [opened, slit / 2 + 0.05]] as const) {
    for (const side of [-1, 1]) {
      kit.box(silver, [side * (slit / 4 + 0.03 + offset), (foot + height) / 2, -radius - 0.35], [slit / 2 + 0.05, height - foot, 0.5]);
      kit.box(silver, [side * (slit / 4 + 0.03 + offset), height - 0.1, -radius * 0.28], [slit / 2 + 0.05, 0.4, radius * 1.52]);
    }
  }
  const [blue, white] = [painted('#2d5fa3'), painted('#e8ebeb')];
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 7.2, secondary: 0.952, top: 6.2, axle: 2, steel: white, middle: blue, cell: blue },
    { floor: foot, axis: foot + 5.4, arm: 2.7, track: 2.5, steel: blue, arms: blue }));
}
