/**
 * arrays.ts
 *
 * Antennas that stand in dozens: each design is drawn once and repeated, so one
 * of them stays below about ten thousand triangles.
 */

import type { Point } from '../assembly';
import { ring } from '../assembly';
import { Kit, mix, type Outline } from '../kit';
import { polygon, rectangle } from '../mounts';
import { addFocus, addFramework, addMirror, panelRings, surfaceAt, type Bowl } from '../reflector';
import { steerable, type SteerableModel } from '../steerable';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, metal, OFF_WHITE, painted, sheeted, WHITE, wireMesh } from '../surfaces';
import type { AntennaSizes } from './sizes';

const onCircle = (angle: number, r: number, y: number): Point => [Math.cos(angle) * r, y, Math.sin(angle) * r];

// ─── VLA ─────────────────────────────────────────────────────

/** A 25 m dish on a fork that turns on a pyramid of pipes, bolted to three piers; railway tracks lead there. */
export function vla({ diameter, focal = 9, subreflector = 2.35 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const [frame, neck, floor, axle, bearing] = [2.3, 6.9, 8.9, 11.9, 4.5];
  const bowl: Bowl = { radius, focal, vertex: 5.2 };

  const fixed = new Kit();
  const feet = ring(3, 4.9, 0, Math.PI / 2);
  for (const [x, , z] of feet) {
    fixed.pipe(CONCRETE, [x, -1, z], [x, frame - 0.35, z], 0.85, { endRadius: 0.7, sides: 12, isCapped: true });
    fixed.box(WHITE, [x, frame - 0.1, z], [1.5, 0.5, 1.5], -Math.atan2(z, x));
  }
  feet.forEach(([x, , z], k) => {
    const [nx, , nz] = feet[(k + 1) % 3];
    fixed.bar(WHITE, [x, frame, z], [nx, frame, nz], 0.55, 0.6);
    for (const share of [0, 0.36, 0.64]) {
      const foot = mix([x, frame, z], [nx, frame, nz], share);
      const angle = Math.atan2(foot[2], foot[0]);
      fixed.pipe(WHITE, foot, onCircle(angle, 1.75, neck - 0.3), 0.24, { sides: 8 });
    }
  });
  fixed.shell(WHITE, [[1.2, frame - 0.2], [1.55, neck - 0.6], [2, neck - 0.5], [2, neck]], { sides: 20 });
  fixed.stair(GALVANISED, WHITE, [3.2, 0, 3.6], [1.6, frame + 0.2, 3.4], 0.8);

  const turning = new Kit();
  turning.pipe(OFF_WHITE, [0, neck, 0], [0, neck + 0.5, 0], 2.1, { sides: 20, isCapped: true });
  turning.box(WHITE, [0, neck + 1.2, 0], [4.4, 1.5, 3.2]);
  for (const side of [-1, 1]) {
    turning.bar(WHITE, [side * 2, neck + 1.2, 0], [side * bearing, axle - 0.2, 0], 0.9, 2.2, { up: [0, 0, 1] });
    turning.pipe(LIGHT_GREY, [side * (bearing - 0.7), axle, 0], [side * (bearing + 0.55), axle, 0], 0.62, { sides: 14, isCapped: true });
    turning.at([side * (bearing + 1.3), 0, 0.4], 0, kit => kit.deck(GALVANISED, WHITE, rectangle(1.5, 2), axle - 1.1, { rails: side > 0 ? [0, 1, 2] : [0, 2, 3] }));
    turning.stair(GALVANISED, WHITE, [side * 2.6, floor, 3.1], [side * (bearing + 0.7), axle - 1.1, 1.2], 0.7);
  }
  turning.deck(GALVANISED, WHITE, rectangle(6, 2.4, [0, 2.7]), floor, { rails: [0, 1, 3] });
  turning.stair(GALVANISED, WHITE, [5.6, 2.6, 3.4], [2.7, floor, 3.4], 0.7);
  turning.at([6.3, 0, 3.4], 0, kit => kit.deck(GALVANISED, WHITE, rectangle(1.6, 1.4), 2.6, { rails: [0, 1, 2] }));

  const dish = new Kit();
  addMirror(dish, bowl, { panels: panelRings(radius, 6, 40, { seam: 0.012 }), color: '#f4f4f1', back: '#d9d8d1', hole: 1.3, sides: 48 });
  addFramework(dish, bowl, { ribs: 16, bays: 5, hub: 2.9, depth: 3.1, rimDepth: 0.75, bar: 0.17 });
  addFocus(dish, bowl, { legs: 4, foot: radius * 0.58, mirror: subreflector, mirrorHeight: focal * 0.9, leg: 0.42, kind: 'plate', cabin: { width: 1.7, height: 1.5, isOpen: true }, sides: 16 });
  // Receivers stand on a ring off the middle
  dish.pipe(WHITE, [0, bowl.vertex - 0.4, 0], [0, bowl.vertex + 1.5, 0], 1.35, { endRadius: 1.25, sides: 20, isCapped: true });
  ring(6, 0.85).forEach(([x, , z], k) => dish.pipe(k % 2 ? OFF_WHITE : LIGHT_GREY, [x, bowl.vertex + 1.5, z], [x, bowl.vertex + 2.1 + (k % 3) * 0.35, z], 0.16, { endRadius: 0.3, sides: 10 }));
  // The room behind the dish, the pipes that hold it on the axle, the gear and the counterweight
  dish.prism(sheeted('#eceeec', { width: 1.6, height: 3 }), polygon(8, 2.7), bowl.vertex - 3.1, bowl.vertex - 0.5, null);
  dish.underside(OFF_WHITE, polygon(8, 2.7), bowl.vertex - 3.1);
  for (const side of [-1, 1]) {
    for (const z of [-2.5, 2.5]) {
      dish.pipe(WHITE, [side * bearing * 0.78, 0, 0], [side * 2, bowl.vertex - 3, z], 0.22, { sides: 8 });
      dish.pipe(WHITE, [side * bearing * 0.78, 0, 0], [side * 0.4, bowl.vertex - 3, z], 0.16, { sides: 8 });
    }
    dish.pipe(WHITE, [side * bearing * 0.8, 0, 0], [0, -1.7, 1.9], 0.2, { sides: 8 });
  }
  dish.pipe(WHITE, [-bearing * 0.85, 0, 0], [bearing * 0.85, 0, 0], 0.3, { sides: 10 });
  const teeth = 14;
  const gear = (share: number, r: number): Point => [0, -Math.sin(share * Math.PI) * r, -Math.cos(share * Math.PI) * r];
  for (let k = 0; k < teeth; k++) {
    dish.bar(WHITE, gear(k / teeth, 3.2), gear((k + 1) / teeth, 3.2), 0.36, 0.3, { up: gear((k + 0.5) / teeth, 1), isOpen: true });
    dish.bar(BLACK, gear(k / teeth, 3.4), gear((k + 1) / teeth, 3.4), 0.2, 0.1, { up: gear((k + 0.5) / teeth, 1), isOpen: true });
  }
  dish.box(WHITE, [0, -2.1, 0.3], [2.7, 1.5, 3]).box(LIGHT_GREY, [0, -2.1, 0.3], [2.76, 0.08, 3.06]);
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: 28.6, radius });
}

// ─── ALMA ────────────────────────────────────────────────────

/** The European design: closed white backs, a heavy fork and legs bent like bows. The 7 m ones are the same idea with straight legs. */
export function alma({ diameter, subreflector = diameter * 0.0625 }: AntennaSizes): SteerableModel {
  const isLarge = diameter > 10;
  const s = diameter / 12;
  const radius = diameter / 2;
  const focal = diameter * 0.4;
  const [skirt, axle] = [2.1 * s, 7 * s];
  const bowl: Bowl = { radius, focal, vertex: 1.9 * s };
  const white = sheeted('#f3f4f3', { width: 1.6, height: 1.6, seam: 0.012 });

  const fixed = new Kit();
  fixed.prism(CONCRETE, polygon(12, 4.6 * s), -1, 0.15);
  const hexagon = (r: number): Outline => [0, 1, 2].flatMap(k => [-0.26, 0.26].map(off => {
    const angle = -((k / 3) * 2 * Math.PI + Math.PI / 2 + off * 1.5);
    return [Math.cos(angle) * r, Math.sin(angle) * r] as const;
  }));
  const [foot, collar] = [hexagon(3.5 * s), hexagon(2.35 * s)];
  const steel = painted('#8f979b');
  foot.forEach(([x0, z0], k) => {
    const [x1, z1] = foot[(k + 1) % 6];
    const [u0, u1] = [collar[k], collar[(k + 1) % 6]];
    fixed.quad(steel, [x0, 0.35, z0], [x1, 0.35, z1], [u1[0], skirt, u1[1]], [u0[0], skirt, u0[1]]);
  });
  fixed.prism(DARK_GREY, foot, 0.1, 0.35);
  fixed.plate(steel, collar, skirt);

  const turning = new Kit();
  turning.pipe(LIGHT_GREY, [0, skirt, 0], [0, skirt + 0.35 * s, 0], 1.95 * s, { sides: 24, isCapped: true });
  turning.box(white, [0, skirt + 1.2 * s, 0], [4.5 * s, 1.7 * s, 3.3 * s]);
  for (const side of [-1, 1]) {
    const arm: [number, number][] = [[-1.65, 0.3], [-1.65, 2], [-0.95, 4.1], [-0.5, 4.95], [0.5, 4.95], [0.95, 4.1], [1.65, 2], [1.65, 0.3]];
    const x = side * 2.35 * s;
    const [inner, outer] = [x - side * 0.5 * s, x + side * 0.5 * s];
    arm.forEach(([z, y], k) => {
      const [nz, ny] = arm[(k + 1) % arm.length];
      const [a, b] = side > 0 ? [inner, outer] : [outer, inner];
      turning.quad(white, [a, skirt + y * s, z * s], [a, skirt + ny * s, nz * s], [b, skirt + ny * s, nz * s], [b, skirt + y * s, z * s]);
    });
    for (const [face, order] of [[Math.max(inner, outer), 1], [Math.min(inner, outer), -1]] as const) {
      for (let k = 0; k < 3; k++) {
        const own = [arm[k], arm[7 - k], arm[6 - k], arm[k + 1]].map(([z, y]) => [face, skirt + y * s, z * s] as Point);
        const [a, b, c, d] = order > 0 ? [own[1], own[0], own[3], own[2]] : own;
        turning.quad(white, a, b, c, d);
      }
    }
    turning.pipe(LIGHT_GREY, [x + side * 0.4 * s, axle, 0], [x + side * 0.75 * s, axle, 0], 0.62 * s, { sides: 18, isCapped: true });
  }
  // Electronics, ducts and the platform behind
  turning.box(OFF_WHITE, [3.45 * s, skirt + 1.7 * s, 0.3 * s], [1.1 * s, 1.9 * s, 1.7 * s]);
  turning.box(DARK_GREY, [4.02 * s, skirt + 1.7 * s, 0.3 * s], [0.04, 1.1 * s, 1.1 * s]);
  turning.deck(GALVANISED, GALVANISED, rectangle(4.6 * s, 1.5 * s, [0, 2.6 * s]), skirt + 0.5 * s, { rails: [0, 1, 3] });
  turning.ladder(GALVANISED, [-1.4 * s, 0.2, 3.5 * s], [-1.4 * s, skirt + 0.5 * s, 3.5 * s], [0, 0, 1]);

  const dish = new Kit();
  addMirror(dish, bowl, { panels: { edges: [1.3, 2.5, 3.6, 4.8, 6].map(r => r * s), counts: [12, 24, 24, 48, 48], seam: 0.008, metalness: 0.55, roughness: 0.38 }, color: '#e6e8ea', back: '#eceeee', hole: 0.35 * s, sides: 48 });
  // The closed back: flat facets from a stiff hub to the rim
  const facets = 24;
  const rim = surfaceAt(bowl, radius);
  dish.shell(white, [[1.75 * s, bowl.vertex - 0.75 * s], [3.9 * s, bowl.vertex + 0.05 * s], [radius, rim - 0.42 * s], [radius, rim]], { sides: facets });
  for (let k = 0; k < facets; k++) {
    const angle = (k / facets) * 2 * Math.PI;
    dish.bar(OFF_WHITE, onCircle(angle, 1.8 * s, bowl.vertex - 0.74 * s), onCircle(angle, 3.9 * s, bowl.vertex + 0.04 * s), 0.05, 0.07, { isOpen: true });
    dish.bar(OFF_WHITE, onCircle(angle, 3.9 * s, bowl.vertex + 0.04 * s), onCircle(angle, radius, rim - 0.43 * s), 0.05, 0.07, { isOpen: true });
  }
  // The room for the receivers sits on the axle
  dish.pipe(white, [0, -1.5 * s, 0], [0, bowl.vertex - 0.7 * s, 0], 1.55 * s, { endRadius: 1.75 * s, sides: 20, isCapped: true });
  dish.pipe(LIGHT_GREY, [-2.2 * s, 0, 0], [2.2 * s, 0, 0], 0.5 * s, { sides: 14 });
  dish.box(OFF_WHITE, [0, -1.1 * s, 1.7 * s], [1.9 * s, 1.4 * s, 0.8 * s]);

  const apex = bowl.vertex + focal * 0.94;
  const bent = (angle: number, share: number, lift: number): Point => {
    // A bow from the rim over to the focus
    const r = radius * 0.97 * (1 - share) + 0.35 * s * share;
    const chord = rim + (apex + 0.3 * s - rim) * share;
    return onCircle(angle, r + lift * 0.6, chord + Math.sin(share * Math.PI) * 0.95 * s * (isLarge ? 1 : 0) + lift);
  };
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + (k * Math.PI) / 2;
    const steps = isLarge ? 9 : 3;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i / steps, (i + 1) / steps];
      const thick = 0.3 * s;
      dish.bar(WHITE, bent(angle, a, 0), bent(angle, b, 0), 0.07 * s, 0.1 * s, { isOpen: true });
      dish.bar(WHITE, bent(angle, a, thick), bent(angle, b, thick), 0.07 * s, 0.1 * s, { isOpen: true });
      dish.bar(WHITE, bent(angle, a, 0), bent(angle, i % 2 ? b : a, thick), 0.05 * s, 0.05 * s, { isOpen: true });
    }
  }
  dish.shell(metal('#d5d9dc'), [[0, apex], [subreflector * 0.3, apex + 0.02 * s], [subreflector / 2, apex + 0.09 * s], [subreflector / 2, apex + 0.16 * s]], { sides: 16 });
  dish.pipe(WHITE, [0, apex + 0.12 * s, 0], [0, apex + 1 * s, 0], 0.34 * s, { sides: 16, isCapped: true });
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: axle + apex + s, radius });
}

// ─── GMRT ────────────────────────────────────────────────────

/** Sixteen bent pipes carry a net of steel wire: from afar one looks right through the dish. */
export function gmrt({ diameter, focal = 18.54, towerHeight = 15, slewRing = 3.6 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const axle = towerHeight + 3.6;
  const bowl: Bowl = { radius, focal, vertex: 2.6 };
  const steel = painted('#dfe2e1');

  const fixed = new Kit();
  fixed.prism(CONCRETE, polygon(8, 5.4, Math.PI / 8), -1, 0.5);
  fixed.shell(CONCRETE, [[4.4, 0.4], [3.1, towerHeight * 0.55], [slewRing / 2 + 0.7, towerHeight - 1.2], [slewRing / 2 + 1.1, towerHeight - 1], [slewRing / 2 + 1.1, towerHeight - 0.2]], { sides: 28 });
  fixed.door(painted('#51606a'), LIGHT_GREY, [0, 0.5, 4.3], [0, 0, 1], 1.5, 2.6);
  fixed.railing(GALVANISED, polygon(12, slewRing / 2 + 1.05).map(([x, z]) => [x, towerHeight - 0.2, z]), { isClosed: true });

  const turning = new Kit();
  turning.pipe(LIGHT_GREY, [0, towerHeight - 0.2, 0], [0, towerHeight + 0.4, 0], slewRing / 2, { sides: 24, isCapped: true });
  const bearing = 3.6;
  turning.box(steel, [0, towerHeight + 0.9, 0], [bearing * 2 + 0.8, 1, 2.8]);
  for (const side of [-1, 1]) {
    for (const z of [-1.3, 1.3]) turning.bar(steel, [side * bearing, towerHeight + 0.8, z], [side * bearing, axle, 0], 0.55, 0.55);
    turning.pipe(LIGHT_GREY, [side * (bearing - 0.5), axle, 0], [side * (bearing + 0.5), axle, 0], 0.55, { sides: 14, isCapped: true });
  }
  turning.box(LIGHT_GREY, [0, towerHeight + 1.9, 1.7], [2.6, 1.3, 1.2]);

  const dish = new Kit();
  const curve = Array.from({ length: 13 }, (_, k) => (radius * k) / 12).map(r => [r, surfaceAt(bowl, r)] as const);
  dish.shell(wireMesh('#c3c8ca', 0.00055, 0.0125), curve, { sides: 48, isInside: true });
  const frames = 16;
  const steps = 7;
  const depth = (r: number) => 1.5 * (1 - (r / radius) ** 2) + 0.25;
  const [upper, lower] = [(r: number) => surfaceAt(bowl, r) - 0.12, (r: number) => surfaceAt(bowl, r) - 0.12 - depth(r)];
  for (let k = 0; k < frames; k++) {
    const [angle, next] = [k, k + 1].map(i => (i / frames) * 2 * Math.PI);
    for (let i = 0; i < steps; i++) {
      const [r0, r1] = [2 + ((radius - 2) * i) / steps, 2 + ((radius - 2) * (i + 1)) / steps];
      dish.bar(steel, onCircle(angle, r0, upper(r0)), onCircle(angle, r1, upper(r1)), 0.13, 0.13, { isOpen: true });
      dish.bar(steel, onCircle(angle, r0, lower(r0)), onCircle(angle, r1, lower(r1)), 0.17, 0.17, { isOpen: true });
      dish.bar(steel, onCircle(angle, i % 2 ? r1 : r0, lower(i % 2 ? r1 : r0)), onCircle(angle, i % 2 ? r0 : r1, upper(i % 2 ? r0 : r1)), 0.09, 0.09, { isOpen: true });
      // Ropes that hold the net in shape between the frames
      const r = r1;
      const parts = 3;
      for (let j = 0; j < parts; j++) {
        const [a, b] = [j / parts, (j + 1) / parts].map(share => angle + (next - angle) * share);
        dish.bar(steel, onCircle(a, r, upper(r)), onCircle(b, r, upper(r)), i === steps - 1 ? 0.2 : 0.05, i === steps - 1 ? 0.2 : 0.05, { isOpen: true });
      }
      if (i % 2 === 1) dish.bar(steel, onCircle(angle, r, lower(r)), onCircle(next, r, lower(r)), 0.1, 0.1, { isOpen: true });
    }
  }
  // Hub, cradle and counterweights
  dish.pipe(steel, [0, 1, 0], [0, surfaceAt(bowl, 2) - 0.1, 0], 2, { sides: 16, isCapped: true });
  for (const side of [-1, 1]) {
    dish.bar(steel, [side * bearing * 0.8, 0, 0], [side * 6.4, lower(6.4), 5], 0.5);
    dish.bar(steel, [side * bearing * 0.8, 0, 0], [side * 6.4, lower(6.4), -5], 0.5);
    dish.bar(steel, [side * bearing * 0.8, 0, 0], [side * 2, 1.3, 0], 0.6);
    dish.bar(steel, [side * 2.4, -0.2, 0], [side * 2.4, -2.1, 3.6], 0.5, 0.7);
    dish.box(LIGHT_GREY, [side * 2.4, -2.5, 4], [1.6, 2, 2]);
  }
  dish.pipe(steel, [-bearing * 0.8, 0, 0], [bearing * 0.8, 0, 0], 0.32, { sides: 10 });
  const teeth = 12;
  const gear = (share: number, r: number): Point => [0, -Math.sin(share * Math.PI) * r, -Math.cos(share * Math.PI) * r];
  for (let k = 0; k < teeth; k++) dish.bar(steel, gear(k / teeth, 2.7), gear((k + 1) / teeth, 2.7), 0.35, 0.3, { up: gear((k + 0.5) / teeth, 1), isOpen: true });
  for (const share of [0.15, 0.5, 0.85]) dish.bar(steel, [0, 0, 0], gear(share, 2.7), 0.25);
  // Four legs hold a box of feeds that turns to change the frequency
  const apex = bowl.vertex + focal;
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + (k * Math.PI) / 2;
    dish.pipe(steel, onCircle(angle, radius * 0.56, surfaceAt(bowl, radius * 0.56)), onCircle(angle, 0.9, apex), 0.17, { sides: 7 });
    dish.bar(steel, onCircle(angle, 0.9, apex), onCircle(angle + Math.PI / 2, 0.9, apex), 0.16, 0.16, { isOpen: true });
    dish.bar(steel, onCircle(angle, 0.9, apex + 1.3), onCircle(angle + Math.PI / 2, 0.9, apex + 1.3), 0.16, 0.16, { isOpen: true });
    dish.bar(steel, onCircle(angle, 0.9, apex), onCircle(angle, 0.9, apex + 1.3), 0.16, 0.16, { isOpen: true });
  }
  dish.box(OFF_WHITE, [0, apex + 0.4, 0], [1, 0.9, 1]);
  for (const [x, y, z] of [[0, -0.75, 0], [0.8, 0.4, 0], [-0.8, 0.4, 0]]) dish.pipe(LIGHT_GREY, [x * 0.5, apex + (y < 0 ? 0 : y), z], [x, apex + y, z], 0.35, { sides: 10, isCapped: true });
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: axle + apex + 1.5, radius });
}

// ─── MeerKAT ─────────────────────────────────────────────────

/** A piece cut from a larger paraboloid: `offset` from its axis to the middle of the piece. */
interface CutDish { width: number; focal: number; offset: number }

/** Height of the surface over the plane through the parent's lowest point; z = 0 is the middle of the piece, +z its far edge. */
const cutSurface = ({ focal, offset }: CutDish, x: number, z: number): number => (x * x + (z + offset) ** 2) / (4 * focal);

/** Nothing stands in front of the dish: a lattice arm below it carries the second mirror. */
export function meerkat({ diameter: width, subreflector = 3.8, axle = 8 }: AntennaSizes): SteerableModel {
  const s = width / 13.5;
  const cut: CutDish = { width, focal: 5.486 * s, offset: 7.9 * s };
  const half = width / 2;
  const steel = painted('#dfe5dc');
  // The axle runs behind the lower half of the dish
  const pivotZ = -1.6 * s;
  const lift = 2.3 * s - cutSurface(cut, 0, pivotZ);
  const surface = (x: number, z: number): Point => [x, cutSurface(cut, x, z) + lift, z - pivotZ];

  const fixed = new Kit();
  fixed.prism(CONCRETE, rectangle(5.2 * s, 5.2 * s), -1, 0.25);
  const neck = axle - 2.1 * s;
  fixed.shell(WHITE, [[1.5 * s, 0.25], [1.5 * s, 0.4], [1.25 * s, 0.4], [1.08 * s, neck - 0.3], [1.25 * s, neck - 0.3], [1.25 * s, neck]], { sides: 24 });
  fixed.door(painted('#c9cfca'), LIGHT_GREY, [0, 0.45, 1.2 * s], [0, 0, 1], 0.85, 1.9);
  fixed.box(OFF_WHITE, [2.1 * s, 0.75, 0.6], [0.7, 1, 1.2]);

  const turning = new Kit();
  turning.pipe(LIGHT_GREY, [0, neck, 0], [0, neck + 0.35, 0], 1.15 * s, { sides: 24, isCapped: true });
  turning.pipe(steel, [0, neck + 0.3, 0], [0, axle - 0.5 * s, 0], 1 * s, { endRadius: 0.85 * s, sides: 20 });
  turning.pipe(steel, [-1.5 * s, axle, 0], [1.5 * s, axle, 0], 0.62 * s, { sides: 16, isCapped: true });
  for (const side of [-1, 1]) turning.box(LIGHT_GREY, [side * 1.3 * s, axle - 0.8 * s, 0.9 * s], [0.7, 0.8, 0.9]);

  const dish = new Kit();
  const mirror = sheeted('#f2f3ef', { width: 2.6 * s, height: 1.7 * s, seam: 0.014, isStaggered: true, roughness: 0.42 });
  const back = painted('#cfd6cc');
  const disc = (u: number, v: number): [number, number] => {
    const [r, angle] = [half * v, u * 2 * Math.PI];
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  dish.inTheOpen(mirror).sheet(mirror, (u, v) => surface(...disc(u, v)), 48, 8, (u, v) => { const [x, z] = disc(u, v); return [x, z * 1.22]; });
  dish.sheet(back, (u, v) => { const [x, y, z] = surface(...disc(1 - u, v)); return [x, y - 0.04, z]; }, 48, 8);
  // Space frame of pipes behind the panels: a net of triangles, deepest behind the middle
  const thickness = (x: number, z: number) => (0.3 + 1.5 * Math.max(0, 1 - Math.hypot(x, z * 0.9) / half)) * s;
  const top = (x: number, z: number): Point => { const [px, py, pz] = surface(x, z); return [px, py - 0.12, pz]; };
  const low = (x: number, z: number): Point => { const [px, py, pz] = surface(x, z); return [px, py - 0.12 - thickness(x, z), pz - thickness(x, z) * 0.45]; };
  const strut = (a: Point, b: Point, w: number) => dish.bar(steel, a, b, w * s, w * s, { isOpen: true });
  const [hoops, spokes] = [4, 14];
  // Every other hoop is turned by half a step, which makes the net triangular
  const node = (hoop: number, spoke: number, at: typeof top): Point => {
    const [r, angle] = [(half * 0.995 * hoop) / hoops, ((spoke + (hoop % 2) / 2) / spokes) * 2 * Math.PI];
    return at(Math.cos(angle) * r, Math.sin(angle) * r);
  };
  for (let hoop = 1; hoop <= hoops; hoop++) {
    for (let k = 0; k < spokes; k++) {
      strut(node(hoop, k, low), node(hoop, k + 1, low), 0.085);
      strut(node(hoop, k, top), node(hoop, k + 1, top), hoop === hoops ? 0.1 : 0.06);
      strut(node(hoop, k, low), node(hoop, k, top), 0.06);
      if (hoop === hoops) continue;
      const outer = hoop % 2 ? [k, k + 1] : [k - 1, k];
      for (const next of outer) {
        strut(node(hoop, k, low), node(hoop + 1, next, low), 0.085);
        strut(node(hoop, k, low), node(hoop + 1, next, top), 0.06);
      }
    }
  }
  // The box that joins the frame to the axle
  for (const side of [-1, 1]) {
    dish.bar(steel, [side * 1.9 * s, 0, 0], low(side * 2.6 * s, -2.2 * s), 0.34 * s, 0.6 * s);
    dish.bar(steel, [side * 1.9 * s, 0, 0], low(side * 2.6 * s, 2 * s), 0.34 * s, 0.6 * s);
    dish.box(steel, [side * 1.85 * s, 0, 0], [0.5 * s, 1.3 * s, 1.5 * s]);
  }
  // The second mirror hollows towards the focus, where all rays cross; the receivers stand between it and the dish
  const focus: Point = [0, cut.focal + lift, -cut.offset - pivotZ];
  const away: Point = [0, 0.42, -0.9];
  const centre = mix(focus, [focus[0], focus[1] + away[1], focus[2] + away[2]], 2.15 * s);
  const facing: Point = [0, -0.16, 0.985]; // back towards the dish
  const right: Point = [1, 0, 0];
  const upward: Point = [0, 0.985, 0.16];
  const bowlAt = (r: number, angle: number, sink = 0): Point => {
    const [a, b] = [Math.cos(angle) * r, Math.sin(angle) * r * 1.12];
    const hollow = -(0.85 * s * (1 - (r / (subreflector / 2)) ** 2)) - sink;
    return [centre[0] + right[0] * a, centre[1] + upward[1] * b + facing[1] * hollow, centre[2] + upward[2] * b + facing[2] * hollow];
  };
  const secondHalf = subreflector / 2;
  dish.sheet(WHITE, (u, v) => bowlAt(secondHalf * v, -u * 2 * Math.PI), 24, 5);
  dish.sheet(back, (u, v) => bowlAt(secondHalf * v, u * 2 * Math.PI, 0.05), 24, 5);
  const holders = [0.12, 0.38, 0.62, 0.88].map(share => bowlAt(secondHalf, share * 2 * Math.PI, 0.05));
  const spine = bowlAt(0, 0, 0.7 * s);
  holders.forEach((p, k) => { strut(p, spine, 0.09); strut(p, holders[(k + 1) % 4], 0.08); });
  // The arm: a lattice from the lower part of the frame out to the second mirror
  const roots: Point[] = [low(-2.7 * s, -4.4 * s), low(2.7 * s, -4.4 * s), low(1.7 * s, -6.2 * s), low(-1.7 * s, -6.2 * s)];
  const tips: Point[] = [holders[2], holders[3], [spine[0] + 0.8 * s, spine[1] - 1.5 * s, spine[2]], [spine[0] - 0.8 * s, spine[1] - 1.5 * s, spine[2]]];
  const bays = 4;
  for (let k = 0; k < bays; k++) {
    const [a, b] = [k / bays, (k + 1) / bays].map(share => roots.map((p, i) => mix(p, tips[i], share)));
    a.forEach((p, i) => {
      const n = (i + 1) % 4;
      strut(p, b[i], 0.11);
      strut(b[i], b[n], 0.07);
      strut(k % 2 ? p : a[n], k % 2 ? b[n] : b[i], 0.065);
    });
  }
  // A turntable of cold receivers
  const table = mix(focus, centre, 0.02);
  const seat: Point = [0, table[1] - 1.7 * s, table[2] - 0.1 * s];
  dish.pipe(LIGHT_GREY, seat, [0, seat[1] + 0.3 * s, seat[2]], 0.85 * s, { sides: 16, isCapped: true });
  for (const [x, , z] of ring(4, 0.55 * s, 0, 0.5)) dish.pipe(OFF_WHITE, [x, seat[1] + 0.3 * s, seat[2] + z], [x, seat[1] + 1.15 * s, seat[2] + z - 0.3 * s], 0.22 * s, { endRadius: 0.32 * s, sides: 10, isCapped: true });
  for (const x of [-0.8, 0.8]) { strut([x * s, seat[1], seat[2]], mix(roots[x < 0 ? 0 : 1], tips[x < 0 ? 0 : 1], 0.6), 0.12); strut([x * s, seat[1], seat[2]], mix(roots[x < 0 ? 3 : 2], tips[x < 0 ? 3 : 2], 0.5), 0.12); }
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: 19.5 * s, radius: half });
}

// ─── Allen Telescope Array ───────────────────────────────────

/** One pressed sheet of aluminium held by struts, with a metal shroud round the second mirror. */
export function ata({ diameter: width, subreflector = 2.4 }: AntennaSizes): SteerableModel {
  const axle = 4.5; // the pedestal is 14 feet tall, says the sign at the site
  const cut: CutDish = { width, focal: 2.45, offset: 3.4 };
  const half = width / 2;
  const pivotZ = 0.1;
  const lift = 1.75 - cutSurface(cut, 0, pivotZ);
  const surface = (x: number, z: number): Point => [x, cutSurface(cut, x, z) + lift, z - pivotZ];
  const aluminium = metal('#c6cacc');

  const fixed = new Kit();
  const post = painted('#c2a457');
  for (const [x, , z] of ring(3, 1.35, 0, Math.PI / 2)) {
    fixed.pipe(CONCRETE, [x, -0.6, z], [x, 0.25, z], 0.24, { sides: 10, isCapped: true });
    fixed.bar(GALVANISED, [x, 0.32, z], [0, 0.32, 0], 0.12, 0.14);
    fixed.bar(GALVANISED, [x, 0.36, z], [x * 0.2, 1.7, z * 0.2], 0.08);
  }
  fixed.pipe(post, [0, 0.25, 0], [0, axle - 0.65, 0], 0.24, { sides: 16 });
  fixed.pipe(GALVANISED, [0, axle - 0.75, 0], [0, axle - 0.65, 0], 0.42, { sides: 16, isCapped: true });
  fixed.box(LIGHT_GREY, [0, 1.6, 0.36], [0.5, 0.7, 0.24]);

  const turning = new Kit();
  turning.pipe(GALVANISED, [0, axle - 0.65, 0], [0, axle - 0.3, 0], 0.3, { sides: 16, isCapped: true });
  for (const side of [-1, 1]) turning.bar(GALVANISED, [side * 0.2, axle - 0.4, 0], [side * 0.55, axle, 0], 0.12, 0.3, { up: [0, 0, 1] });
  turning.pipe(GALVANISED, [-0.7, axle, 0], [0.7, axle, 0], 0.1, { sides: 10, isCapped: true });
  turning.box(DARK_GREY, [0, axle - 0.2, 0.4], [0.3, 0.3, 0.4]);

  const dish = new Kit();
  const disc = (u: number, v: number): [number, number] => {
    const [r, angle] = [half * v, u * 2 * Math.PI];
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  const skin = metal('#d2d5d6');
  dish.inTheOpen(skin).sheet(skin, (u, v) => surface(...disc(u, v)), 48, 8);
  dish.sheet(aluminium, (u, v) => { const [x, y, z] = surface(...disc(1 - u, v)); return [x, y - 0.02, z]; }, 48, 8);
  const rim = 32;
  const edgeAt = (k: number) => { const [x, y, z] = surface(...disc(k / rim, 1)); return [x, y - 0.05, z] as Point; };
  for (let k = 0; k < rim; k++) dish.bar(GALVANISED, edgeAt(k), edgeAt(k + 1), 0.07, 0.12, { isOpen: true });
  // Struts run from a hub behind the axle to the rim
  const hub: Point = [0, -0.55, 0];
  for (let k = 0; k < 12; k++) dish.pipe(aluminium, hub, edgeAt((k / 12) * rim), 0.035, { sides: 6 });
  dish.pipe(GALVANISED, hub, [0, surface(0, pivotZ)[1] - 0.05, 0], 0.16, { sides: 10 });
  dish.box(GALVANISED, [0, 0, 0], [1, 0.3, 0.3]);
  // The shroud: a half cone from the dish's lower edge round the second mirror, closed by a white radome
  const focus: Point = [0, cut.focal + lift, -cut.offset - pivotZ];
  const second: Point = [0, focus[1] + 0.45, focus[2] - 0.75];
  const ringAt = (share: number, angle: number): Point => {
    const near = surface(Math.cos(angle) * 1.05, -half + 0.35 + (1 + Math.sin(angle)) * 0.75);
    const far: Point = [second[0] + Math.cos(angle) * subreflector * 0.5, second[1] + Math.sin(angle) * subreflector * 0.52, second[2] - 0.25 + Math.sin(angle) * 0.2];
    return mix(near, far, share);
  };
  const shroud = metal('#b4b8ba');
  dish.sheet(shroud, (u, v) => ringAt(v, u * Math.PI + Math.PI), 16, 3);
  dish.sheet(shroud, (u, v) => ringAt(v, 2 * Math.PI - u * Math.PI), 16, 3);
  const radome = painted('#e9ebe8');
  dish.sheet(radome, (u, v) => ringAt(v, u * Math.PI), 16, 3).sheet(radome, (u, v) => ringAt(v, Math.PI - u * Math.PI), 16, 3);
  dish.sheet(aluminium, (u, v) => {
    const [r, angle] = [v * subreflector * 0.5, u * 2 * Math.PI];
    return [second[0] + Math.cos(angle) * r, second[1] + Math.sin(angle) * r * 1.04, second[2] - 0.25 - 0.5 * (1 - v * v) + Math.sin(angle) * r * 0.16];
  }, 24, 4);
  for (const angle of [0.1, 3.04, 4.71]) dish.pipe(aluminium, ringAt(1, angle), hub, 0.035, { sides: 6 });
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish.build(), axis: axle, height: 8.2, radius: half });
}

