/**
 * maunakea.ts
 *
 * The observatories on Maunakea. Mirrors and domes have their published sizes;
 * the heights of drums, walkways and annexes, and every dome without a
 * published size, were measured in the USGS laser scan of 2017.
 */

import { Kit } from '../kit';
import { rectangle } from '../mounts';
import { DARK_GREY, GALVANISED, LIGHT_GREY, matt, OFF_WHITE, painted, sheeted } from '../surfaces';
import { addArch, addArchLadder, addRing, addWalkway, circle, goredSkin, roundedRectangle, type Slit } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth, equatorial } from './optical';
import { addPartingShutters, addRoundDome, addShutter, centred, DOOR, INTO_GROUND, type RoundDome } from './round-dome';
import { addLouvreColumn, addSlitHall, addWalls, addTerrace, mirrored } from './slit-hall';

const LATITUDE = 19.825 * (Math.PI / 180);

// ─── W. M. Keck Observatory ──────────────────────────────────

export function keck(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const slit: Slit = { width: 11.6, from: 6, to: 106 };
  const skin = goredSkin('#eff1f0', radius, 60, { height: 3.1, seam: 0.022, roughness: 0.42, dirt: 0.25 });
  const dome: RoundDome = { radius, middle: height - radius - 1, foot: 5.2, slit, skin };
  addRoundDome(parts, dome);
  addShutter(parts, dome, sheeted('#e6e9e8', { width: 12.2, height: 2.6, seam: 0.09, roughness: 0.45, dirt: 0.35 }), { segments: 9, lift: 0.5 });
  const rim = Math.sqrt(radius ** 2 - (dome.middle - dome.foot) ** 2);
  fixed.shell(sheeted('#dcdfdd', { width: 1.2, height: 5, rib: 0.3, ribDepth: 0.4 }), [[rim + 0.3, INTO_GROUND], [rim + 0.3, dome.foot - 0.5]], { sides: 96 });
  addRing(fixed, LIGHT_GREY, [rim - 0.6, rim + 0.7], [dome.foot - 0.5, dome.foot - 0.05]);
  addFloor(fixed, rim, 2);
  centred(turning, dome.middle, kit => {
    for (const side of [-1, 1]) {
      const x = side * (slit.width / 2 + 0.75);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, DARK_GREY, { x, width: 0.7, inner: r - 0.1, outer: r + 1.05, angles: [-4, 152] });
      addArchLadder(kit, GALVANISED, side * (slit.width / 2 + 1.7), Math.sqrt(radius ** 2 - (slit.width / 2 + 1.7) ** 2), [2, 120]);
    }
    // Small round vents low on the ball
    const y = -5.4;
    const r = Math.sqrt(radius ** 2 - y * y);
    circle(20, 1, 0, Math.PI / 20).forEach(([c, , s]) => kit.pipe(LIGHT_GREY, [c * (r - 0.2), y, s * (r - 0.2)], [c * (r + 0.14), y - 0.05, s * (r + 0.14)], 0.38, { sides: 14, isCapped: true }));
    // Level platform on the top
    kit.deck(GALVANISED, GALVANISED, rectangle(slit.width + 2.2, 5, [0, 1]), radius + 0.45);
  });
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 17.5, secondary: 1.4, top: 15.6, axle: 4.1, segments: { rings: 3, open: 1, pitch: 1.56 }, frame: 5.7, steel: painted('#dfe5e8'), middle: painted('#c9d6de'), cell: painted('#7d97ab') },
    { floor: 2, axis: 12.2, arm: 7.2, track: 6.6, platform: 4.2, steel: painted('#9fb4c4'), arms: painted('#b8c9d4') }));
}

// ─── Subaru Telescope ────────────────────────────────────────

export function subaru(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const white = sheeted('#eceeed', { width: 3, height: 6, rib: 0.3, ribDepth: 0.35, roughness: 0.5, dirt: 0.35 });
  const silver = sheeted('#c4ccd1', { width: 1.5, height: 3.7, rib: 0.25, ribDepth: 0.55, metalness: 0.6, roughness: 0.38, dirt: 0.3 });
  const collar = sheeted('#aeb5b9', { width: 2.4, height: 3, rib: 0.3, ribDepth: 0.4, metalness: 0.45, roughness: 0.42, dirt: 0.4 });
  const [ledge, shoulder, roof, slit] = [12.4, 22.4, height - 2, 11.3];
  // The round building, its gallery and the lift tower to the north
  fixed.shell(white, [[radius, INTO_GROUND], [radius, ledge - 1.5], [radius + 1.2, ledge - 0.4]], { sides: 96 });
  addWalkway(fixed, LIGHT_GREY, GALVANISED, [radius - 1.5, radius + 1.8], ledge);
  addFloor(fixed, radius, 12);
  circle(24, 1, 0).forEach(([c, , s], k) => {
    if (k % 6 === 1) fixed.door(DOOR, LIGHT_GREY, [c * radius, 0, s * radius], [c, 0, s], 3.2, 3.6);
    else if (k % 2 === 0) fixed.window(LIGHT_GREY, [c * radius, 6.4, s * radius], [c, 0, s], 1.2, 0.8);
  });
  const north = -radius - 6.2;
  fixed.prism(white, rectangle(5.4, 5.4, [0, north]), INTO_GROUND, shoulder, LIGHT_GREY);
  for (const y of [ledge - 1.4, shoulder - 3.2]) fixed.box(white, [0, y + 1.3, -radius - 2], [3.6, 2.6, 4.6]);
  // The turning part: a collar of flat sheets, then the oval hall
  turning.prism(collar, circle(40, radius - 0.4, 0).map(([x, , z]) => [x, z] as const).reverse(), ledge + 0.5, shoulder, null);
  turning.shell(DARK_GREY, [[radius - 0.9, ledge], [radius - 0.9, ledge + 0.5]], { sides: 64 });
  turning.railing(GALVANISED, circle(44, radius - 0.8, shoulder), { isClosed: true, spacing: 3 });
  circle(40, radius - 0.38, ledge + 4).forEach(([x, y, z], k) => {
    if (k % 5 === 1) turning.louvres(LIGHT_GREY, DARK_GREY, [x, y, z], [x / radius, 0, z / radius], 2, 4.6, 9);
  });
  const [length, width] = [radius + 0.9, 15.5];
  const from = Math.asin(slit / 2 / width);
  const half = Array.from({ length: 19 }, (_, k) => {
    const angle = from + ((Math.PI - 2 * from) * k) / 18;
    return [Math.sin(angle) * width, -Math.cos(angle) * length] as const;
  });
  const front = half[0][1];
  const plan = [...half, ...[...mirrored(half)].reverse()];
  addTerrace(turning, LIGHT_GREY, plan, plan.map(([x, z]) => [x, z].map(v => (v * (radius - 0.4)) / Math.hypot(x, z)) as [number, number]), shoulder);
  addSlitHall(parts, { half, low: shoulder, high: roof, skin: silver, roof: LIGHT_GREY, roofEnd: -front - 2 });
  for (const k of [5, 9, 13]) {
    for (const side of [-1, 1]) {
      const [[x0, z0], [x1, z1]] = [half[k], half[k + 1]];
      addLouvreColumn(turning, silver, DARK_GREY, [side * (x0 + x1) / 2, (z0 + z1) / 2], 1.7, [shoulder + 2.2, roof - 1.6], 5);
    }
  }
  // Front doors slide aside, the roof shutter slides back. They stand taller than the hall
  const leaf = (kit: Kit, side: number, offset: number) => kit.box(silver, [side * (slit / 4 + offset), (shoulder - 1.4 + height) / 2, front - 0.9], [slit / 2, height - shoulder + 1.4, 1.4]);
  const lid = (kit: Kit, start: number, end: number) => kit.box(silver, [0, height - 0.6, (start + end) / 2], [slit + 0.4, 1.2, end - start]);
  for (const side of [-1, 1]) {
    leaf(shut, side, 0);
    leaf(opened, side, slit / 2 + 0.3);
  }
  lid(shut, front - 1.6, -front + 1.6);
  lid(opened, 6, -front + 11);
  turning.box(silver, [0, (shoulder + height) / 2, -front + 0.7], [slit + 0.6, height - shoulder, 1.4]);
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 15, secondary: 1.33, top: 13.4, axle: 3.6, frame: 5.4, steel: painted('#dfe3e4'), middle: painted('#cfd6d9'), cell: painted('#4f6f8a') },
    { floor: 12, axis: 24.4, arm: 7.6, track: 7.8, platform: 5.2, steel: painted('#48708f'), arms: painted('#5b86a5') }));
}

// ─── International Gemini Observatory ────────────────────────

/** Both Gemini telescopes stand in the same building; the northern one was scanned. */
export function gemini(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, mirror, slit: width = 10 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2 + 0.4;
  const silver = goredSkin('#c9ced1', radius, 40, { height: 2.1, seam: 0.03, metalness: 0.62, roughness: 0.42, dirt: 0.28 });
  const gate = sheeted('#ced3d5', { width: 2.9, height: 9, seam: 0.03, metalness: 0.62, roughness: 0.36, dirt: 0.25 });
  const ribbed = sheeted('#d3d6d6', { width: 2.8, height: 7, rib: 0.4, ribDepth: 0.45, metalness: 0.4, roughness: 0.45, dirt: 0.35 });
  const slit: Slit = { width, from: 0, to: 112 };
  const drum = diameter / 2 - 0.2;
  const dome: RoundDome = { radius, middle: 20.8, foot: 17, slit, skin: silver };
  addRoundDome(parts, dome);
  addShutter(parts, dome, silver, { lift: 0.9, segments: 2 });
  fixed.shell(ribbed, [[drum, INTO_GROUND], [drum, 11]], { sides: 96 });
  addRing(fixed, LIGHT_GREY, [drum - 0.2, drum + 0.5], [10.8, 11.3], 96);
  addRing(fixed, silver, [drum - 0.6, drum + 0.1], [11.3, 16.4], 96);
  addWalkway(fixed, GALVANISED, GALVANISED, [drum, drum + 1.9], 11.4);
  addFloor(fixed, drum, 11);
  fixed.door(DOOR, LIGHT_GREY, [0, 0.2, drum], [0, 0, 1], 5, 5.4);
  addRing(turning, LIGHT_GREY, [drum - 0.4, drum + 1.7], [16.4, 17], 96);
  centred(turning, dome.middle, kit => {
    // Vent gates: two bulging bands on each side
    const start = Math.asin((width / 2 + 2) / radius);
    const sweep = Math.PI - 2 * start;
    const lower = [[radius - 0.6, -3.9], [radius + 1.3, -2.4], [radius + 1.9, -0.6], [radius + 1.7, 0.5]] as const;
    const upper = [[radius + 1.7, 0.5], [radius + 1.9, 1.4], [radius + 1.1, 3.4], [radius - 1.4, 5]] as const;
    for (const from of [-Math.PI / 2 + start, Math.PI / 2 + start]) {
      for (const band of [lower, upper]) {
        kit.shell(gate, band, { sides: 56, start: from, sweep });
        for (const [angle, isStart] of [[from, true], [from + sweep, false]] as const) {
          const at = (r: number, y: number): [number, number, number] => [Math.cos(angle) * r, y, Math.sin(angle) * r];
          for (let k = 0; k + 1 < band.length; k++) {
            const [[r0, y0], [r1, y1]] = [band[k], band[k + 1]];
            const corners = [at(radius - 2, y0), at(r0, y0), at(r1, y1), at(radius - 2, y1)];
            if (!isStart) corners.reverse();
            kit.quad(gate, corners[0], corners[1], corners[2], corners[3]);
          }
        }
      }
      kit.shell(DARK_GREY, [[radius + 1.74, 0.36], [radius + 1.78, 0.62]], { sides: 56, start: from, sweep });
    }
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 1.15);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, silver, { x, width: 1.9, inner: r - 0.3, outer: r + 1.3, angles: [-11, 150] });
      addArchLadder(kit, GALVANISED, x, r + 1.3, [-6, 128]);
    }
    kit.deck(GALVANISED, GALVANISED, rectangle(width + 3.6, 6.4, [0, 3.4]), radius + 1.5);
  });
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 14.4, secondary: 1, top: 12.6, axle: 2.6, frame: 4.9, steel: painted('#e4e7e7'), middle: painted('#28519a'), cell: painted('#28519a') },
    { floor: 11, axis: 19.4, arm: 6.4, track: 5.6, steel: painted('#2b55a0'), arms: painted('#2b55a0') }));
}

/** Gemini North's low support building, as the scan shows it: a long hall and a lower one beside it. */
export function geminiNorth(sizes: EnclosureSizes): EnclosureModel {
  const model = gemini(sizes);
  const kit = new Kit();
  const wall = sheeted('#e3e4e0', { width: 3, height: 4, rib: 0.3, ribDepth: 0.3 });
  const [high, low] = [[[-24.2, 15.7], [-30.2, 29.7], [4.7, 42.7], [9.7, 28.7]], [[-30.2, 29.2], [-37.2, 32.7], [-34, 37], [1.7, 49.7], [4.7, 42.7]]] as const;
  kit.prism(wall, high, INTO_GROUND, 8.7, LIGHT_GREY).prism(wall, low, INTO_GROUND, 6.6, LIGHT_GREY);
  for (const share of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) kit.window(LIGHT_GREY, [-34 + 35.7 * share, 4.6, 37 + 12.7 * share], [-0.335, 0, 0.942], 2.4, 1.1, { panes: 2 });
  model.object.add(kit.build());
  return model;
}

// ─── Canada-France-Hawaii Telescope ──────────────────────────

export function cfht(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.7;
  const slit: Slit = { width: 7, from: 8, to: 104 };
  const white = goredSkin('#eceeec', radius, 48, { height: 5.4, seam: 0.035, roughness: 0.44, dirt: 0.3 });
  const wall = sheeted('#e6e8e5', { width: 2, height: 5, rib: 0.35, ribDepth: 0.4, dirt: 0.4 });
  const [ring, drum] = [11, radius - 1.4];
  const dome: RoundDome = { radius, middle, foot: ring + 2.4, slit, skin: white };
  addRoundDome(parts, dome);
  addShutter(parts, dome, sheeted('#e8eae8', { width: 7.6, height: 3, seam: 0.05, dirt: 0.35 }), { lift: 0.6 });
  fixed.shell(wall, [[drum, INTO_GROUND], [drum, ring]], { sides: 96 });
  // Two lean-tos on the south side
  for (const [from, to] of [[40, 90], [105, 120]].map(ends => ends.map(degrees => (degrees * Math.PI) / 180))) {
    fixed.shell(wall, [[drum + 1.9, INTO_GROUND], [drum + 1.9, 2.1], [drum - 0.1, 3.6]], { sides: 12, start: from, sweep: to - from });
    for (const [angle, side] of [[from, 1], [to, -1]]) {
      const at = (r: number, y: number): [number, number, number] => [Math.cos(angle) * r, y, Math.sin(angle) * r];
      const corners = [at(drum - 0.2, INTO_GROUND), at(drum + 1.9, INTO_GROUND), at(drum + 1.9, 2.1), at(drum - 0.2, 3.6)];
      if (side < 0) corners.reverse();
      fixed.quad(wall, corners[0], corners[1], corners[2], corners[3]);
    }
  }
  fixed.door(DOOR, LIGHT_GREY, [0, 0, drum], [0, 0, 1], 3, 3.4);
  addWalkway(fixed, LIGHT_GREY, OFF_WHITE, [drum - 0.4, radius + 0.5], ring);
  addFloor(fixed, drum, ring + 0.2);
  turning.shell(white, [[drum + 0.35, ring + 0.15], [drum + 0.35, ring + 2.2], [Math.sqrt(radius ** 2 - (dome.foot - middle) ** 2), dome.foot]], { sides: 96 });
  centred(turning, middle, kit => {
    // Round openings with fans, low on the dome, and the vents cut into it later
    for (let k = 0; k < 24; k++) {
      const angle = ((k + 0.5) / 24) * 2 * Math.PI;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const y = -4.6;
      const r = Math.sqrt(radius ** 2 - y * y);
      kit.pipe(LIGHT_GREY, [c * (r - 0.2), y, s * (r - 0.2)], [c * (r + 0.16), y - 0.05, s * (r + 0.16)], 0.42, { sides: 16, isCapped: true });
    }
    for (const turn of [0.62, 1.05, 1.48, 1.91, 2.34, 2.77]) {
      for (const side of [-1, 1]) {
        kit.at([0, 0, 0], side * turn, () => kit.louvres(OFF_WHITE, DARK_GREY, [0, 0.4, -radius - 0.02], [0, 0, -1], 3.4, 3.6, 7));
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (slit.width / 2 + 0.55);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, white, { x, width: 0.55, inner: r - 0.2, outer: r + 0.85, angles: [2, 160] });
    }
    kit.deck(LIGHT_GREY, OFF_WHITE, rectangle(slit.width + 1.4, 5, [0, 2]), radius + 0.6);
  });
  const cream = painted('#e9e3d0');
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 13.5, secondary: 1.35, top: 12.2, axle: 4.4, steel: painted('#e8e8e4'), cell: painted('#dcd9cc') },
    { latitude: LATITUDE, floor: ring + 0.2, axis: middle, kind: 'horseshoe', width: 4.9, reach: [5, 6.4], steel: cream, wheel: painted('#c9cbc8') }));
}

// ─── NASA Infrared Telescope Facility ────────────────────────

export function irtf(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius;
  const slit: Slit = { width: 4.6, from: 8, to: 108 };
  const silver = goredSkin('#cdd3d6', radius, 30, { height: 30, seam: 0.05, metalness: 0.85, roughness: 0.3, dirt: 0.3 });
  const roof = 4.4;
  const dome: RoundDome = { radius, middle, foot: roof + 1.4, slit, skin: silver };
  addRoundDome(parts, dome);
  addShutter(parts, dome, silver, { lift: 0.3, segments: 5 });
  // The wide, low building; the dome stands on its flat roof
  const wall = sheeted('#eceeec', { width: 1.2, height: 6, rib: 0.3, ribDepth: 0.35, dirt: 0.3 });
  fixed.prism(wall, roundedRectangle([-17, 18], [-15, 16], 2.4), INTO_GROUND, roof, matt('#d9dad6'));
  fixed.prism(LIGHT_GREY, roundedRectangle([-17.06, 18.06], [-15.06, 16.06], 2.45), roof - 0.28, roof + 0.12, null);
  fixed.window(LIGHT_GREY, [-10, 1.9, 16], [0, 0, 1], 0.9, 0.7).window(LIGHT_GREY, [6, 1.9, 16], [0, 0, 1], 0.9, 0.7);
  fixed.door(DOOR, LIGHT_GREY, [18, 0, 3], [1, 0, 0], 3.4, 3.4).door(DOOR, LIGHT_GREY, [18, 0, -6], [1, 0, 0]);
  addRing(fixed, OFF_WHITE, [radius - 0.4, radius + 0.75], [roof - 0.1, roof + 1.2], 72);
  addWalkway(fixed, LIGHT_GREY, GALVANISED, [radius + 0.6, radius + 1.5], roof + 0.95);
  addFloor(fixed, radius, roof + 0.1);
  centred(turning, middle, kit => {
    for (const side of [-1, 1]) {
      const x = side * (slit.width / 2 + 0.4);
      const r = Math.sqrt(radius ** 2 - x * x);
      addArch(kit, silver, { x, width: 0.4, inner: r - 0.1, outer: r + 0.6, angles: [0, 176] });
      addArchLadder(kit, GALVANISED, side * (slit.width / 2 + 1), Math.sqrt(radius ** 2 - (slit.width / 2 + 1) ** 2), [94, 172]);
    }
    // Behind the top, clear of what the telescope sees
    kit.deck(GALVANISED, GALVANISED, rectangle(slit.width + 2, 4.6, [0, 2.1]), radius + 0.35);
  });
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 8, secondary: 0.24, top: 7.3, axle: 2.6, steel: painted('#8fa7b8'), cell: painted('#8fa7b8') },
    { latitude: LATITUDE, floor: roof + 0.1, axis: middle + 0.6, kind: 'frame', width: 2.7, reach: [4.4, 4.6], steel: painted('#5e7f98') }));
}

// ─── United Kingdom Infrared Telescope ───────────────────────

export function ukirt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = 9.13;
  const skirt = diameter / 2 - 0.35;
  const middle = height - radius - 0.6;
  const slit: Slit = { width: 6, from: 0, to: 116 };
  const dark = goredSkin('#989fa3', radius, 44, { height: 40, rib: 1.3, ribDepth: 0.5, seam: 0.03, metalness: 0.75, roughness: 0.42, dirt: 0.5 });
  const plates = sheeted('#a5abae', { width: 1.7, height: 2, seam: 0.03, metalness: 0.7, roughness: 0.44, dirt: 0.45 });
  const roof = 4.6;
  const dome: RoundDome = { radius, middle, foot: middle, slit, skin: dark };
  addRoundDome(parts, dome);
  const front = Math.asin((slit.width / 2 + 0.2) / skirt);
  turning.shell(plates, [[skirt, roof + 0.6], [skirt, middle]], { sides: 72, start: -Math.PI / 2 + front, sweep: 2 * Math.PI - 2 * front });
  addRing(turning, LIGHT_GREY, [skirt - 0.5, skirt + 0.2], [roof + 0.3, roof + 0.7]);
  turning.bar(dark, [-slit.width / 2, middle - 1, -skirt + 0.5], [slit.width / 2, middle - 1, -skirt + 0.5], 0.4, 2);
  // Louvred boxes round the foot of the ball
  for (let k = 3; k <= 15; k++) {
    turning.at([0, 0, 0], (k / 18) * 2 * Math.PI, kit => {
      const [low, high, out] = [middle, middle + 3.35, -diameter / 2];
      kit.box(plates, [0, (low + high) / 2, out / 2 - 2.6], [3.36, high - low, 4.9]);
      kit.box(LIGHT_GREY, [0, high + 0.05, out + 1.2], [3.5, 0.14, 2.8]);
      for (const x of [-0.8, 0.8]) kit.louvres(LIGHT_GREY, DARK_GREY, [x, (low + high) / 2 + 0.1, out - 0.07], [0, 0, -1], 1.4, 2.6, 9);
    });
  }
  addPartingShutters(parts, dome, plates, { lift: 0.65, angles: [-14, 122] });
  // The building below and the workshops, on ground that falls away to the south
  const wall = sheeted('#d8d9d3', { width: 1, height: 5, rib: 0.25, ribDepth: 0.5, dirt: 0.6 });
  fixed.shell(painted('#e2e0d6'), [[skirt + 0.6, INTO_GROUND], [skirt + 0.6, roof + 0.2], [skirt - 0.6, roof + 0.25]], { sides: 72 });
  fixed.prism(wall, rectangle(18, 12, [14, -6.3]), INTO_GROUND, roof, LIGHT_GREY);
  fixed.prism(wall, rectangle(13, 5, [-1.5, -11.8]), INTO_GROUND, 3.6, LIGHT_GREY);
  for (const x of [8, 13, 18]) fixed.window(LIGHT_GREY, [x, 1.9, -12.3], [0, 0, -1], 1.5, 1.2, { panes: 2 });
  fixed.railing(GALVANISED, [[6, roof, -12], [22.6, roof, -12], [22.6, roof, -0.6], [12, roof, -0.6]]);
  addFloor(fixed, skirt, roof + 0.2);
  return enclosure(parts, sizes, () => equatorial(
    { mirror, focal: 9.5, secondary: 0.31, top: 8.4, axle: 2.7, steel: painted('#5c7487'), cell: painted('#5c7487') },
    { latitude: LATITUDE, floor: roof + 0.2, axis: middle + 0.4, kind: 'frame', width: 3.1, reach: [4.6, 4.8], steel: painted('#47677f') }));
}

// ─── James Clerk Maxwell Telescope ───────────────────────────

/** The dish works behind a white cloth that only radio waves pass, so an open carousel shows the cloth. */
export function jcmt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const foot = 3.7;
  const eaves = height - 3.4;
  const white = sheeted('#eef0ee', { width: 3.3, height: 5, seam: 0.05, roughness: 0.5, dirt: 0.3 });
  const cloth = sheeted('#f4f3ec', { width: 2.6, height: 24, seam: 0.02, roughness: 0.95, dirt: 0.2 });
  fixed.shell(OFF_WHITE, [[radius + 1.4, INTO_GROUND], [radius + 1.4, foot - 0.4], [radius + 0.6, foot]], { sides: 72 });
  addRing(fixed, DARK_GREY, [radius - 0.6, radius + 0.3], [foot - 0.1, foot + 0.35]);
  // Flat walls round the back, an opening nearly as wide as the dish in front
  const wide = 17.4;
  const from = Math.asin(wide / 2 / radius);
  const walls = Array.from({ length: 16 }, (_, k) => {
    const angle = from + ((2 * Math.PI - 2 * from) * k) / 15;
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius] as const;
  }).reverse();
  const front = walls[0][1];
  addWalls(turning, white, walls, foot + 0.3, eaves);
  turning.prism(white, circle(32, radius + 0.7, 0).map(([x, , z]) => [x, z] as const).reverse(), eaves, height - 1.4, LIGHT_GREY);
  turning.prism(LIGHT_GREY, circle(24, radius * 0.6, 0).map(([x, , z]) => [x, z] as const).reverse(), height - 1.4, height - 0.7);
  turning.railing(GALVANISED, circle(32, radius + 0.4, height - 1.4), { isClosed: true, spacing: 3 });
  for (const row of [0.32, 0.36, 0.64, 0.68]) {
    for (let k = 3; k < 12; k += 4) {
      const [[x0, z0], [x1, z1]] = [walls[k], walls[k + 1]];
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const reach = Math.hypot(x, z);
      turning.window(LIGHT_GREY, [x, foot + (eaves - foot) * row, z], [x / reach, 0, z / reach], 2.6, 0.7, { panes: 3 });
    }
  }
  // The frame ahead of the roof that carries the doors
  const [near, far] = [front, front - 8];
  for (const side of [-1, 1]) turning.truss(LIGHT_GREY, [side * 8.7, height - 2.4, near + 2], [side * 8.7, height - 2.4, far], { width: 1, depth: 1.8, bays: 6, chord: 0.18 });
  turning.truss(LIGHT_GREY, [-8.7, height - 2.4, far], [8.7, height - 2.4, far], { width: 1, depth: 1.8, bays: 9, chord: 0.18 });
  const wall = (eaves + foot) / 2 + 0.3;
  const tall = eaves - foot + 0.4;
  for (const side of [-1, 1]) {
    shut.box(white, [(side * wide) / 4, wall, front - 0.5], [wide / 2 - 0.06, tall, 0.5]);
    opened.box(white, [side * (wide * 0.72), wall, front + 2.6], [wide / 2 - 0.06, tall, 0.5], side * -0.62);
  }
  opened.quad(cloth, [wide / 2, foot + 0.3, front - 0.1], [-wide / 2, foot + 0.3, front - 0.1], [-wide / 2, eaves, front - 0.1], [wide / 2, eaves, front - 0.1]);
  return enclosure(parts, sizes);
}
