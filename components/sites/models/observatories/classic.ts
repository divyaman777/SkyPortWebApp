/**
 * classic.ts
 *
 * The great domes of the four-metre age and the Gran Telescopio Canarias.
 * Hale's cornices and drum, and Mayall's gallery and tower, have the heights
 * measured in USGS laser scans (2016 and 2018); other proportions follow photos.
 */

import type { Point } from '../assembly';
import type { Kit } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addArch, addArchLadder, addRing, addWalkway, circle, goredSkin, ringSector, type Slit } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth, equatorial } from './optical';
import { addPartingShutters, addRoundDome, addShutter, centred, DOOR, INTO_GROUND, type RoundDome } from './round-dome';
import { rectangle } from '../mounts';

const DEGREE = Math.PI / 180;

/** Shutter rails and their hand rails beside a slit. */
function addSlitArches(kit: Kit, surface: Surface, { radius, slit }: RoundDome, { width, depth, angles }: { width: number; depth: number; angles: readonly [number, number] }): void {
  for (const side of [-1, 1]) {
    const x = side * (slit.width / 2 + width / 2 + 0.25);
    const r = Math.sqrt(radius ** 2 - x * x);
    addArch(kit, surface, { x, width, inner: r - 0.2, outer: r + depth, angles });
  }
}

// ─── Hale Telescope, Palomar ─────────────────────────────────

export function hale(sizes: EnclosureSizes): EnclosureModel {
  const { height, mirror, slit: width = 9.1 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = 20.1;
  const middle = height - radius - 0.7;
  const slit: Slit = { width, from: 2, to: 112 };
  const cream = painted('#efeadb');
  const skin = goredSkin('#efeadb', radius, 40, { height: 4.2, seam: 0.018, roughness: 0.46, dirt: 0.25 });
  const stone = sheeted('#e7e1d0', { width: 3.2, height: 4.2, seam: 0.02, roughness: 0.75, dirt: 0.4 });
  const dome: RoundDome = { radius, middle, foot: middle, slit, skin };
  addRoundDome(parts, dome);
  addPartingShutters(parts, dome, skin, { lift: 0.75, angles: [-9, 118] });
  // Ledge under the shutters, and stepped cornices where the turning part meets the drum
  turning.shell(skin, [[radius, 17.2], [radius, middle]], { sides: 96 });
  centred(turning, middle, kit => {
    const ledge = ringSector(radius - 0.3, radius + 1.3, (width + 1.8) / radius);
    kit.prism(cream, ledge, -3.95, -3.25).underside(cream, ledge, -3.95);
    addArchLadder(kit, OFF_WHITE, width + 1.4, Math.sqrt(radius ** 2 - (width + 1.4) ** 2), [8, 84]);
  });
  addRing(turning, cream, [radius - 0.5, radius + 1.5], [16.3, 17.2], 96);
  addRing(turning, cream, [radius - 0.5, radius + 0.9], [15.4, 16.3], 96);
  addRing(fixed, cream, [radius - 0.5, radius + 2.2], [12.6, 13.6], 96);
  addRing(fixed, cream, [radius - 0.5, radius + 1.6], [13.6, 14.5], 96);
  fixed.shell(cream, [[radius + 0.7, 14.5], [radius + 0.7, 15.35]], { sides: 96 });
  fixed.shell(stone, [[radius + 0.3, INTO_GROUND], [radius + 0.3, 12.6]], { sides: 96 });
  addRing(fixed, cream, [radius, radius + 0.8], [INTO_GROUND, 1.2], 96);
  fixed.railing(OFF_WHITE, circle(56, radius + 2, 13.6), { isClosed: true, spacing: 3 });
  circle(24, radius + 0.3, 0).forEach(([x, , z], k) => {
    const out: Point = [x / (radius + 0.3), 0, z / (radius + 0.3)];
    if (k === 6) {
      fixed.box(stone, [x + out[0] * 0.6, 2.6, z + out[2] * 0.6], [6.4, 5.2, 3], Math.atan2(out[0], out[2]));
      fixed.door(DOOR, BLACK, [x + out[0] * 2.1, 0.1, z + out[2] * 2.1], out, 2.4, 3.2);
    } else if (k % 2 === 0) fixed.window(DARK_GREY, [x, 3, z], out, 1, 1.7, { bars: 2 });
  });
  addFloor(fixed, radius, 9.5);
  const grey = painted('#a9b0b0');
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 16.9, secondary: 1.05, top: 16.4, axle: 5.6, frame: 3.3, frameHeight: 1.5, steel: grey, cell: grey },
    { latitude: 33.356 * DEGREE, floor: 9.5, axis: middle - 0.6, kind: 'horseshoe', width: 7, reach: [8.4, 8.6], steel: grey, wheel: painted('#969e9f') }));
}

// ─── Mayall Telescope, Kitt Peak ─────────────────────────────

/** A tower folded into tall triangles that lean in and out by turns, with a bar along each fold. */
function addFoldedTower(kit: Kit, skin: Surface, folds: number, [low, lowRadius]: readonly [number, number], [high, highRadius]: readonly [number, number]): void {
  const corner = (k: number, isHigh: boolean): Point => {
    const angle = ((k + (isHigh ? 0.5 : 0)) / folds) * 2 * Math.PI;
    const r = isHigh ? highRadius : lowRadius;
    return [Math.cos(angle) * r, isHigh ? high : low, Math.sin(angle) * r];
  };
  const step = (2 * Math.PI) / folds;
  // Two sheets per fold carry the seams of the cladding: across, and up
  const across = lowRadius * step;
  for (let k = 0; k < folds; k++) {
    const [a, b, c, d] = [corner(k, false), corner(k + 1, false), corner(k, true), corner(k + 1, true)];
    kit.sheet(skin, (u, v) => [b[0] + (a[0] - b[0]) * u + (c[0] - b[0] - (a[0] - b[0]) * u) * v, low + (high - low) * v, b[2] + (a[2] - b[2]) * u + (c[2] - b[2] - (a[2] - b[2]) * u) * v], 6, 8, (u, v) => [((u - 0.5) * (1 - v) + 0.5) * across, v * (high - low)]);
    kit.sheet(skin, (u, v) => [b[0] + (d[0] + (c[0] - d[0]) * u - b[0]) * v, low + (high - low) * v, b[2] + (d[2] + (c[2] - d[2]) * u - b[2]) * v], 6, 8, (u, v) => [((u - 0.5) * v + 0.5) * across, v * (high - low)]);
    for (const [from, to] of [[a, c], [b, c]] as const) kit.bar(WHITE, from, to, 0.28);
  }
}

export function mayall(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.5;
  const slit: Slit = { width: 7.6, from: -4, to: 108 };
  const white = goredSkin('#eef0ef', radius, 44, { height: 4.6, seam: 0.03, roughness: 0.42, dirt: 0.25 });
  const panel = sheeted('#e9ecec', { width: 2.4, height: 3.5, rib: 0.4, ribDepth: 0.3, roughness: 0.5, dirt: 0.3 });
  const [gallery, wall] = [29.4, radius + 0.4];
  const dome: RoundDome = { radius, middle, foot: middle, slit: { ...slit, from: 0 }, skin: white };
  addRoundDome(parts, dome);
  addShutter(parts, { ...dome, slit }, white, { lift: 0.7, segments: 2 });
  turning.shell(white, [[wall, gallery + 1.6], [radius, middle]], { sides: 96 });
  centred(turning, middle, kit => {
    addSlitArches(kit, white, dome, { width: 0.8, depth: 1.05, angles: [-14, 158] });
    addArchLadder(kit, WHITE, -(slit.width / 2 + 0.65), radius + 0.86, [4, 100]);
    kit.deck(LIGHT_GREY, WHITE, rectangle(slit.width + 1.6, 5, [0, 1.6]), radius + 1);
  });
  // Small openings in two rows, all the way round but for the slit
  for (let k = 0; k < 44; k++) {
    const angle = ((k + 0.5) / 44) * 2 * Math.PI;
    if (Math.abs(Math.sin(angle) + 1) < 0.09) continue;
    const out: Point = [Math.cos(angle), 0, Math.sin(angle)];
    if (k % 6 === 5) continue;
    for (const y of [middle - 2.6, middle - 0.7]) turning.window(LIGHT_GREY, [out[0] * (radius + 0.15), y, out[2] * (radius + 0.15)], out, 1.35, 1.1);
  }
  addRing(turning, LIGHT_GREY, [radius - 0.6, radius + 0.9], [gallery + 1.1, gallery + 1.6], 96);
  addRing(fixed, WHITE, [radius - 1.4, radius + 1.1], [gallery - 0.9, gallery], 96);
  addWalkway(fixed, LIGHT_GREY, WHITE, [radius, radius + 1.8], gallery + 0.1);
  addFoldedTower(fixed, panel, 12, [0.4, 16.2], [gallery - 1, 15.9]);
  fixed.shell(CONCRETE, [[16.5, INTO_GROUND], [16.5, 0.5], [15.6, 0.5]], { sides: 48 });
  addFloor(fixed, radius, 27.6);
  const blue = painted('#1f62a8');
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 10.7, secondary: 1.3, top: 9.6, axle: 3.1, steel: WHITE, cell: WHITE },
    { latitude: 31.964 * DEGREE, floor: 27.6, axis: 38.6, kind: 'horseshoe', width: 6, reach: [5.6, 6.4], steel: blue, wheel: blue }));
}

// ─── Anglo-Australian Telescope ──────────────────────────────

export function aat(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.5;
  const slit: Slit = { width: 6, from: 0, to: 106 };
  const white = goredSkin('#f0f2f1', radius, 72, { height: 40, rib: 1.57, ribDepth: 0.35, seam: 0.02, roughness: 0.42, dirt: 0.2 });
  const ribbed = sheeted('#eceeec', { width: 1.6, height: 40, rib: 0.8, ribDepth: 0.5, roughness: 0.48, dirt: 0.25 });
  const brick = sheeted('#6d5548', { width: 0.45, height: 0.15, seam: 0.012, isStaggered: true, roughness: 0.92, dirt: 0.7 });
  const top = middle - 3.4;
  const dome: RoundDome = { radius, middle, foot: middle, slit, skin: white };
  addRoundDome(parts, dome);
  addShutter(parts, dome, white, { lift: 0.55 });
  turning.shell(white, [[radius, top + 1.2], [radius, middle]], { sides: 144 });
  addRing(turning, WHITE, [radius - 0.4, radius + 0.55], [middle - 0.5, middle - 0.05], 96);
  addRing(turning, WHITE, [radius - 0.4, radius + 0.8], [top + 0.9, top + 1.5], 96);
  centred(turning, middle, kit => addSlitArches(kit, white, dome, { width: 0.6, depth: 0.7, angles: [-4, 150] }));
  addWalkway(fixed, LIGHT_GREY, WHITE, [radius - 0.4, radius + 1.5], top + 0.4);
  // The round tower widens a little towards its brick foot
  fixed.shell(ribbed, [[radius + 1.1, 5.4], [radius - 0.3, top - 0.3]], { sides: 144 });
  addRing(fixed, DARK_GREY, [radius - 0.8, radius - 0.1], [top - 0.3, top + 0.1], 96);
  fixed.shell(brick, [[radius + 1.8, INTO_GROUND], [radius + 1.8, 5.2]], { sides: 96 });
  addRing(fixed, LIGHT_GREY, [radius + 1, radius + 1.95], [5.2, 5.5], 96);
  for (const k of [2, 7, 13]) {
    const angle = (k / 16) * 2 * Math.PI;
    const out: Point = [Math.cos(angle), 0, Math.sin(angle)];
    fixed.window(LIGHT_GREY, [out[0] * (radius + 0.13), top - 7, out[2] * (radius + 0.13)], out, 2.4, 1.7, { panes: 4 });
    fixed.window(LIGHT_GREY, [out[0] * (radius + 1.8), 2.6, out[2] * (radius + 1.8)], out, 2.2, 1.4, { panes: 3 });
  }
  addFloor(fixed, radius, top - 1);
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 12.7, secondary: 1.47, top: 11.2, axle: 3.6, steel: painted('#25282a'), middle: WHITE, cell: WHITE },
    { latitude: -31.277 * DEGREE, floor: top - 1, axis: middle, kind: 'horseshoe', width: 6, reach: [5.8, 6.6], steel: WHITE, wheel: WHITE }));
}

// ─── ESO 3.6-metre telescope, La Silla ───────────────────────

export function eso36(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2 - 0.4;
  const middle = height - radius - 0.6;
  const slit: Slit = { width: 6, from: 0, to: 110 };
  const white = goredSkin('#eef0ee', radius, 48, { height: 4.4, seam: 0.03, roughness: 0.42, dirt: 0.25 });
  const silver = sheeted('#d6dcdf', { width: 1.2, height: 6, rib: 0.24, ribDepth: 0.45, metalness: 0.4, roughness: 0.42, dirt: 0.3 });
  const eaves = middle - 3.2;
  const dome: RoundDome = { radius, middle, foot: middle, slit, skin: white };
  addRoundDome(parts, dome);
  addShutter(parts, dome, white, { lift: 0.6, segments: 2 });
  turning.shell(white, [[radius, eaves + 0.5], [radius, middle]], { sides: 96 });
  centred(turning, middle, kit => addSlitArches(kit, white, dome, { width: 0.7, depth: 0.8, angles: [-8, 154] }));
  circle(48, radius, middle - 1.6).forEach(([x, y, z], k) => {
    if (k % 2 || Math.abs(z / radius + 1) < 0.05) return;
    turning.window(LIGHT_GREY, [x, y, z], [x / radius, 0, z / radius], 1, 0.9);
  });
  addWalkway(fixed, LIGHT_GREY, GALVANISED, [radius - 0.4, radius + 1.1], eaves);
  fixed.shell(silver, [[diameter / 2, INTO_GROUND], [diameter / 2, eaves - 0.2]], { sides: 96 });
  fixed.door(DOOR, LIGHT_GREY, [0, 0, diameter / 2], [0, 0, 1], 4, 5);
  addFloor(fixed, radius, eaves + 0.1);
  const blue = painted('#6f90a8');
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 10.9, secondary: 0.33, top: 9.7, axle: 3.2, steel: painted('#d6dcde'), cell: blue },
    { latitude: -29.261 * DEGREE, floor: eaves + 0.1, axis: middle, kind: 'horseshoe', width: 5, reach: [5.2, 6], steel: blue, wheel: blue }));
}

// ─── Gran Telescopio Canarias ────────────────────────────────

export function gtc(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror, slit: width = 13 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.9;
  const foot = height - 24;
  const slit: Slit = { width, from: 4, to: 110 };
  const silver = goredSkin('#c5cbcf', radius, 32, { height: 3.4, seam: 0.045, metalness: 0.75, roughness: 0.34, dirt: 0.25 });
  const white = sheeted('#eceeed', { width: 3, height: 3.4, seam: 0.03, dirt: 0.3 });
  const dome: RoundDome = { radius, middle, foot, slit, skin: silver };
  addRoundDome(parts, dome);
  addShutter(parts, dome, silver, { lift: 0.8, segments: 7 });
  centred(turning, middle, kit => {
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 0.7);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, painted('#d9d0a8'), { x, width: 0.5, inner: r - 0.1, outer: r + 1.2, angles: [-14, 164] });
      addArchLadder(kit, GALVANISED, side * (width / 2 + 1.7), Math.sqrt(radius ** 2 - (width / 2 + 1.7) ** 2), [0, 130]);
    }
    // Windows that let the wind through stand in two rows below the middle
    for (const [y, count] of [[1.6, 26], [-3.4, 26]] as const) {
      const r = Math.sqrt(radius ** 2 - y * y);
      circle(count, r - 0.05, y).forEach(([px, py, pz]) => {
        if (pz < 0 && Math.abs(px) < width / 2 + 2.2) return;
        kit.louvres(silver, DARK_GREY, [px, py, pz], [px / r, 0, pz / r], 2.7, 2.7, 6);
      });
    }
  });
  for (const y of [middle - 6, middle - 1, middle + 4]) {
    const r = Math.sqrt(radius ** 2 - (y - middle) ** 2);
    const from = Math.asin((width / 2 + 1.2) / r);
    turning.shell(LIGHT_GREY, [[r, y - 0.12], [r + 0.4, y - 0.12], [r + 0.4, y + 0.12], [r, y + 0.12]], { sides: 72, start: -Math.PI / 2 + from, sweep: 2 * Math.PI - 2 * from });
  }
  const rim = Math.sqrt(radius ** 2 - (middle - foot) ** 2);
  addRing(turning, LIGHT_GREY, [rim - 0.8, rim + 0.5], [foot - 0.7, foot + 0.1], 96);
  fixed.shell(white, [[rim + 0.6, INTO_GROUND], [rim + 0.6, foot - 0.9]], { sides: 96 });
  addWalkway(fixed, LIGHT_GREY, GALVANISED, [rim + 0.4, rim + 2.3], foot - 0.8);
  addWalkway(fixed, LIGHT_GREY, GALVANISED, [rim + 0.4, rim + 1.9], foot - 6.4);
  circle(20, rim + 0.6, foot - 3.4).forEach(([x, y, z]) => fixed.louvres(OFF_WHITE, DARK_GREY, [x, y, z], [x / (rim + 0.6), 0, z / (rim + 0.6)], 2.6, 2.4, 6));
  fixed.door(DOOR, LIGHT_GREY, [0, 0, rim + 0.6], [0, 0, 1], 5, 5.4);
  addFloor(fixed, rim, foot - 0.6);
  const [blue, pale] = [painted('#3f6f9f'), painted('#dfe4e6')];
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 16.5, secondary: 1.06, top: 14.7, axle: 4.4, segments: { rings: 3, open: 1, pitch: 1.62 }, frame: 6, steel: pale, middle: blue, cell: blue },
    { floor: foot - 0.6, axis: middle - 0.2, arm: 7.4, track: 7, platform: 4, steel: blue, arms: blue }));
}
