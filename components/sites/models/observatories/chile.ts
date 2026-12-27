/** ESO's telescopes in Chile: the VLT's four large ones, the NTT and the ELT, which is still being built. */

import type { Point } from '../assembly';
import { Kit, type Outline } from '../kit';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, matt, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addArch, addBall, addBand, addProfile, addRing, circle, goredSkin, lowerBall } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureSizes } from './observatory';
import { addFloor, altAzimuth } from './optical';
import { centred, DOOR, INTO_GROUND } from './round-dome';
import { addSlitHall, addWalls } from './slit-hall';

// ─── Very Large Telescope ────────────────────────────────────

const ALUMINIUM = sheeted('#c9cccb', { width: 1.45, height: 6, seam: 0.03, metalness: 0.45, roughness: 0.45, dirt: 0.3 });
const CORRUGATED = sheeted('#cfd1cf', { width: 1.1, height: 7.8, rib: 0.28, ribDepth: 0.55, metalness: 0.45, roughness: 0.42, dirt: 0.25 });
const ESO_BLUE = painted('#3e5a72');

/** A sash window with its flap propped open. */
function addFlap(kit: Kit, centre: Point, out: Point): void {
  kit.at(centre, Math.atan2(out[0], out[2]), () => {
    kit.window(ESO_BLUE, [0, 0, 0], [0, 0, 1], 1.7, 0.95, { panes: 2 });
    kit.quad(ALUMINIUM, [-0.95, -0.05, 1.05], [0.95, -0.05, 1.05], [0.95, 0.55, 0.06], [-0.95, 0.55, 0.06]);
    kit.quad(ESO_BLUE, [0.95, -0.08, 1.05], [-0.95, -0.08, 1.05], [-0.95, 0.52, 0.06], [0.95, 0.52, 0.06]);
  });
}

/** A Unit Telescope: a fixed ring on concrete fins, a band of sliding panels, and the hall with its two tall doors. */
export function vlt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror, slit = 9.5 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const [band, hall] = [4.5, 10.2];
  const concrete = matt('#cfcac0');
  // Sloping blue apron, inner wall, fins and the ring they carry
  fixed.shell(CONCRETE, [[radius + 0.6, INTO_GROUND], [radius + 0.6, 0.25], [radius, 0.3]], { sides: 72 });
  fixed.shell(ESO_BLUE, [[radius, 0.3], [radius - 3.4, 1.5]], { sides: 72 });
  fixed.shell(CORRUGATED, [[radius - 3.4, 0.3], [radius - 3.4, band]], { sides: 72 });
  fixed.around(18, (_, k) => {
    fixed.box(concrete, [0, band / 2 + 0.1, radius - 0.75], [0.62, band, 1]);
    if (k % 3 === 0) fixed.box(concrete, [0, band / 2, radius - 2], [0.4, band, 3.2]);
    if (k === 1 || k === 10) fixed.door(DOOR, LIGHT_GREY, [1.2, 1.5, radius - 3.4], [0, 0, 1], 1.8, 2.4);
  });
  addRing(fixed, concrete, [radius - 3.6, radius], [band - 0.35, band], 72);
  addFloor(fixed, radius - 0.4, band + 0.05);
  // Turning band: 24 flat sides, some of them sliding panels in front of open steelwork
  const sides = 24;
  const step = (2 * Math.PI) / sides;
  const face = radius * Math.cos(step / 2) - 0.15;
  const width = 2 * face * Math.tan(step / 2);
  for (let k = 0; k < sides; k++) {
    turning.at([0, 0, 0], k * step, kit => {
      const isOpening = k % 6 === 0;
      const middle = (band + hall) / 2;
      if (!isOpening) {
        kit.quad(ALUMINIUM, [-width / 2, band + 0.1, face], [width / 2, band + 0.1, face], [width / 2, hall, face], [-width / 2, hall, face]);
        if (k % 6 === 1 || k % 6 === 5) kit.box(CORRUGATED, [0, middle, face + 0.22], [width * 0.92, hall - band - 0.9, 0.18]);
        return;
      }
      kit.quad(BLACK, [-width / 2, band + 0.1, face - 0.7], [width / 2, band + 0.1, face - 0.7], [width / 2, hall, face - 0.7], [-width / 2, hall, face - 0.7]);
      for (const x of [-width / 2 + 0.1, 0, width / 2 - 0.1]) kit.bar(ESO_BLUE, [x, band + 0.1, face - 0.1], [x, hall, face - 0.1], 0.22);
      for (const share of [0.08, 0.36, 0.64, 0.94]) kit.bar(ESO_BLUE, [-width / 2, band + (hall - band) * share, face - 0.1], [width / 2, band + (hall - band) * share, face - 0.1], 0.14);
      for (const side of [-1, 1]) kit.bar(ESO_BLUE, [side * width / 2, band + 0.5, face - 0.2], [0, hall - 0.5, face - 0.2], 0.1);
    });
  }
  addRing(turning, ALUMINIUM, [radius - 0.8, radius + 0.12], [band - 0.05, band + 0.3], 48);
  addRing(turning, ESO_BLUE, [radius - 0.9, radius + 0.2], [hall - 0.1, hall + 0.25], 48);
  // The hall: eleven flat sides on each half; its roof falls towards the back
  const front = -radius * 0.9;
  const eaves = height - 1.6;
  const half: Outline = [[slit / 2 + 0.2, front], ...Array.from({ length: 10 }, (_, k) => {
    const angle = 0.56 + ((Math.PI - 0.56 - 0.36) * k) / 9;
    return [Math.sin(angle) * (radius - 0.1), -Math.cos(angle) * (radius - 0.1)] as const;
  })];
  addSlitHall(parts, { half, low: hall + 0.2, high: eaves, fall: 3.4, skin: ALUMINIUM, roof: ALUMINIUM, roofEnd: 7, sill: 2 });
  for (const side of [-1, 1]) {
    for (const k of [4, 6, 7]) {
      const [[x0, z0], [x1, z1]] = [half[k], half[k + 1]];
      const [x, z] = [(side * (x0 + x1)) / 2, (z0 + z1) / 2];
      const reach = Math.hypot(x, z);
      const along: Point = [-z / reach, 0, x / reach];
      for (const y of [16.4, 21.2]) {
        for (const s of [-1.02, 1.02]) addFlap(turning, [x + along[0] * s, y, z + along[2] * s], [x / reach, 0, z / reach]);
      }
    }
  }
  // Two doors, bent over the edge of the roof, on a blue rail
  const leaf = slit / 2 + 1.7;
  const [low, top] = [hall + 2.4, height];
  turning.box(ESO_BLUE, [0, low - 0.35, front - 1.3], [leaf * 2 + 9.6, 0.7, 0.9]);
  turning.box(ALUMINIUM, [0, hall + 1.1, front - 0.3], [leaf * 2, 1.5, 0.9]);
  for (const [kit, offset] of [[shut, 0], [opened, slit / 2 + 0.1]] as const) {
    for (const side of [-1, 1]) {
      const x = side * (leaf / 2 + 0.03 + offset);
      kit.box(CORRUGATED, [x, (low + top) / 2, front - 1.3], [leaf, top - low, 1.5]);
      kit.quad(ALUMINIUM, [x - leaf / 2, top - 0.05, front - 0.6], [x + leaf / 2, top - 0.05, front - 0.6], [x + leaf / 2, top - 2.2, 7.6], [x - leaf / 2, top - 2.2, 7.6]);
      kit.quad(ALUMINIUM, [x - leaf / 2, eaves - 3.2, 7.6], [x + leaf / 2, eaves - 3.2, 7.6], [x + leaf / 2, top - 2.2, 7.6], [x - leaf / 2, top - 2.2, 7.6]);
      for (const edge of [-1, 1]) {
        const [a, b, c, d]: Point[] = [[x + edge * leaf / 2, eaves - 0.3, front - 0.6], [x + edge * leaf / 2, eaves - 2.9, 7.6], [x + edge * leaf / 2, top - 2.2, 7.6], [x + edge * leaf / 2, top - 0.05, front - 0.6]];
        if (edge > 0) kit.quad(ALUMINIUM, b, a, d, c);
        else kit.quad(ALUMINIUM, a, b, c, d);
      }
    }
  }
  const [pale, blue] = [painted('#bfc5c8'), painted('#2f5488')];
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 14.4, secondary: 1.12, top: 12.4, axle: 4, frame: 5.1, frameHeight: 2.6, steel: pale, middle: pale, cell: pale },
    { floor: band + 0.05, axis: 13.2, arm: 6.7, track: 6.4, platform: 5, steel: blue, arms: blue }));
}

// ─── New Technology Telescope ────────────────────────────────

export function ntt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const across = diameter / 2;
  const skin = sheeted('#d3dadd', { width: 0.9, height: 6, rib: 0.45, ribDepth: 0.55, metalness: 0.35, roughness: 0.45, dirt: 0.25 });
  const [foot, eaves, slit] = [1.7, 11.8, 5.6];
  fixed.shell(CONCRETE, [[across + 0.9, INTO_GROUND], [across + 0.9, 0.35], [across - 0.6, 0.4]], { sides: 48 });
  fixed.shell(painted('#dfe3e3'), [[across - 0.5, 0.3], [across - 0.5, foot - 0.2]], { sides: 48 });
  addRing(turning, LIGHT_GREY, [across - 1, across + 0.3], [foot - 0.25, foot], 48);
  addFloor(fixed, across - 0.6, foot);
  // Octagon whose two side roofs lean against a tall spine along the slit
  const corner = across * Math.tan(Math.PI / 8);
  const spine = slit / 2 + 0.35;
  const side: Outline = [[spine, across], [corner, across], [across, corner], [across, -corner], [corner, -across], [spine, -across]];
  const [ridge, tail] = [height - 1.1, across * 0.78];
  const peak = ridge - 1.7;
  addWalls(turning, skin, side, foot, eaves);
  addWalls(turning, skin, side.map(([x, z]) => [-x, z] as const).reverse(), foot, eaves);
  for (const hand of [-1, 1]) {
    const facing = (surface: Surface, corners: readonly Point[]) => {
      const [a, b, c] = hand > 0 ? corners : [...corners].reverse();
      turning.facet(surface, a, b, c);
    };
    const eave = side.map(([x, z]): Point => [hand * x, eaves, z]);
    const top = side.map(([, z]): Point => [hand * spine, peak, Math.max(-across + 0.4, Math.min(tail, z * 0.94))]);
    for (let k = 0; k + 1 < side.length; k++) {
      facing(skin, [eave[k], eave[k + 1], top[k + 1]]);
      if (Math.abs(top[k][2] - top[k + 1][2]) > 0.05) facing(skin, [eave[k], top[k + 1], top[k]]);
    }
    // Wall of the spine, with the frames inside and the braces outside that hold it upright
    turning.box(skin, [hand * spine, (peak + ridge) / 2 - 0.2, (tail - across + 0.4) / 2], [0.3, ridge - peak + 0.6, tail + across - 0.4]);
    turning.railing(GALVANISED, [[hand * (spine + 0.05), ridge + 0.1, -across + 1], [hand * (spine + 0.05), ridge + 0.1, tail]]);
    for (const z of [-0.55, 0, 0.5]) turning.bar(WHITE, [hand * (across - 0.5), eaves + 0.5, z * across], [hand * (spine + 0.2), ridge - 0.2, z * across], 0.14);
    const inside: Outline = hand > 0 ? [[spine - 0.16, -across], [spine - 0.16, across]] : [[-spine + 0.16, across], [-spine + 0.16, -across]];
    addWalls(opened, LIGHT_GREY, inside, foot, eaves);
    addWalls(opened, LIGHT_GREY, inside.map(([x, z]) => [x, Math.min(z, tail)] as const), eaves, ridge);
    for (const z of [-0.8, -0.4, 0, 0.4, 0.75]) opened.bar(LIGHT_GREY, [hand * (spine - 0.3), foot, z * across], [hand * (spine - 0.3), ridge, z * across], 0.24);
  }
  // Back of the spine: upright to the eaves, then sloping up to its roof
  turning.box(skin, [0, (foot + eaves) / 2, across - 0.16], [spine * 2, eaves - foot, 0.3]);
  addProfile(turning, skin, [[across, eaves], [tail, ridge], [tail - 0.3, ridge], [across - 0.3, eaves]], [-spine - 0.15, spine + 0.15]);
  turning.box(skin, [0, (foot + 4.6) / 2, -across + 0.1], [spine * 2, 4.6 - foot, 0.5]);
  turning.box(LIGHT_GREY, [0, 4.75, -across - 0.35], [spine * 4 + 0.8, 0.3, 0.8]);
  for (const [kit, offset] of [[shut, 0], [opened, spine + 0.1]] as const) {
    for (const hand of [-1, 1]) {
      const x = hand * (spine / 2 + 0.02 + offset);
      kit.box(skin, [x, (5 + height) / 2, -across - 0.4], [spine, height - 5, 0.9]);
      kit.box(skin, [x, ridge + 0.2, (tail - across) / 2], [spine + 0.1, 0.36, tail + across]);
      kit.railing(GALVANISED, [[x - spine / 2, height, -across - 0.7], [x + spine / 2, height, -across - 0.7]]);
    }
  }
  turning.stair(GALVANISED, GALVANISED, [-across - 2.4, 0, across * 0.5], [-across - 0.5, foot + 0.2, across * 0.5]);
  const [grey, dark] = [painted('#bfc6c9'), painted('#5b646a')];
  return enclosure(parts, sizes, () => altAzimuth(
    { mirror, focal: 7.7, secondary: 0.875, top: 6.4, axle: 1.6, steel: dark, middle: grey, cell: grey },
    { floor: foot, axis: 7, arm: 2.65, track: 2.6, steel: grey, arms: grey }));
}

// ─── Extremely Large Telescope ───────────────────────────────

/** The dome as it stands: full height, able to turn, doors shut. The mirror is not in yet, so it never opens. */
export function elt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, slit: width = 41 } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const [pier, foot] = [11, 21];
  const radius = diameter / 2 - 1.1;
  const middle = height - radius - 1.4;
  const skin = goredSkin('#c7cdd0', radius, 56, { height: 3.9, seam: 0.05, metalness: 0.5, roughness: 0.42, dirt: 0.2 });
  const doors: Surface = sheeted('#d2d7d9', { width: 5.8, height: 3.9, seam: 0.06, metalness: 0.5, roughness: 0.38, dirt: 0.15 });
  const concrete = sheeted('#c4beb2', { width: 4.5, height: 2.6, seam: 0.03, roughness: 0.9, dirt: 0.55 });
  const base = radius - 2.2;
  fixed.shell(concrete, [[base, INTO_GROUND], [base, pier]], { sides: 120 });
  addRing(fixed, concrete, [base - 1, base + 1], [pier - 1, pier], 120);
  circle(48, base, 5).forEach(([x, y, z]) => fixed.louvres(LIGHT_GREY, DARK_GREY, [x, y, z], [x / base, 0, z / base], 2.6, 3.2, 7));
  const rim = Math.sqrt(radius ** 2 - (middle - foot) ** 2);
  turning.shell(skin, [[base + 0.4, pier + 0.3], [base + 0.4, 15.5], [rim, foot]], { sides: 120 });
  addRing(turning, DARK_GREY, [base - 0.8, base + 0.2], [pier, pier + 0.35], 120);
  const slit = { width, from: 0, to: 116 };
  centred(turning, middle, kit => {
    addBall(kit, skin, radius, slit);
    kit.shell(skin, lowerBall(radius, foot - middle), { sides: 120 });
    // Two doors curved like the ball, each half the opening and an overlap wide
    const shell = radius + 1.4;
    for (const side of [-1, 1]) {
      const [near, far] = [0.12, width / 2 + 2.4];
      const x = side > 0 ? [near, far] as const : [-far, -near] as const;
      addBand(kit, doors, shell, { x, angles: [-14, 122], across: 8 });
      addArch(kit, LIGHT_GREY, { x: side * far, width: 0.7, inner: radius * Math.cos(Math.asin(far / radius)) - 0.4, outer: Math.sqrt(shell ** 2 - far ** 2) + 0.05, angles: [-14, 122] });
      addArch(kit, LIGHT_GREY, { x: side * 0.45, width: 0.5, inner: shell - 0.8, outer: shell + 0.12, angles: [-14, 122] });
      // The rear end of the door, from its skin down to the ball
      const [rear, slices] = [(122 * Math.PI) / 180, 8];
      const at = (across: number, r: number): Point => {
        const reach = Math.sqrt(r ** 2 - across ** 2);
        return [across, Math.sin(rear) * reach, -Math.cos(rear) * reach];
      };
      for (let k = 0; k < slices; k++) {
        const [a, b] = [x[0] + ((x[1] - x[0]) * k) / slices, x[0] + ((x[1] - x[0]) * (k + 1)) / slices];
        kit.quad(LIGHT_GREY, at(a, radius - 0.2), at(b, radius - 0.2), at(b, shell), at(a, shell));
      }
      // Rows of louvres beside the doors
      for (const degrees of [18, 30, 42]) {
        for (const reach of [28, 34]) {
          const r = Math.sqrt(radius ** 2 - reach ** 2);
          const angle = (degrees * Math.PI) / 180;
          const centre: Point = [side * reach, Math.sin(angle) * r + 0.1, -Math.cos(angle) * r - 0.2];
          kit.window(LIGHT_GREY, centre, [side * reach / radius, 0, -Math.cos(angle) * r / radius], 4, 3, { panes: 4, pane: DARK_GREY });
        }
      }
    }
    // Shelf under the doors; its two wings carry them when they stand open
    const sill = -Math.sin((14 * Math.PI) / 180) * shell;
    const out = -Math.cos((14 * Math.PI) / 180) * shell;
    const reach = width / 2;
    const shelf: Outline = [[reach + 11, out + 9], [reach + 6, out + 3], [reach - 3, out - 1.2], [-reach + 3, out - 1.2], [-reach - 6, out + 3], [-reach - 11, out + 9], [-reach - 9, out + 17], [reach + 9, out + 17]];
    const under = shelf.map(([x, z]) => [x * 0.9, z + 3] as const);
    kit.prism(skin, shelf, sill - 1.6, sill, LIGHT_GREY);
    kit.underside(LIGHT_GREY, shelf, sill - 1.6);
    kit.prism(LIGHT_GREY, under, sill - 3.6, sill - 1.6, null).underside(LIGHT_GREY, under, sill - 3.6);
  });
  return enclosure(parts, sizes);
}
