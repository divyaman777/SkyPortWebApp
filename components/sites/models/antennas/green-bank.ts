/**
 * The Green Bank Telescope. Its dish is a piece of a 208 m paraboloid that
 * starts 4 m from the middle, so that nothing stands in the way of the waves:
 * the arm with the receivers rises beside it. Published: aperture 100 m, focal
 * length 60 m, rail 64 m, elevation axle 48.3 m above the ground, gear of 30 m
 * radius, 148 m in all. The steelwork follows photographs.
 */

import { ring, type Point } from '../assembly';
import { Kit, mix } from '../kit';
import { addBogie, addCabin, addTrack, newMount, rectangle, type Mount } from '../mounts';
import { steerable, type SteerableModel } from '../steerable';
import { DARK_GREY, GALVANISED, LIGHT_GREY, painted, reflectorPanels, sheeted, WHITE } from '../surfaces';

const SIZES = { focal: 60, across: 100, offset: 54, axle: 48.3, vertex: 33, rail: 32, gear: 30, height: 148 };
const HALF = SIZES.across / 2;

/** z runs from the arm's side (+) to the far edge (-); the parent's axis stands at z = offset. */
const surface = (x: number, z: number): number => SIZES.vertex + (x * x + (SIZES.offset - z) ** 2) / (4 * SIZES.focal);

function dish(): Kit {
  const kit = new Kit();
  const { offset, vertex, focal, gear } = SIZES;
  // 2004 panels lie in 44 tiers round the parent's axis; the texture coordinates are polar about it
  const tiers = Array.from({ length: 44 }, (_, k) => 4 + ((k + 1) * 100) / 44);
  const panels = reflectorPanels('#f1f2f0', { edges: tiers, counts: tiers.map(r => Math.max(8, Math.round((2 * Math.PI * r) / 2.3))), seam: 0.03 });
  const backs = reflectorPanels('#c9cdcc', { edges: tiers, counts: tiers.map(r => Math.max(8, Math.round((2 * Math.PI * r) / 2.3))), seam: 0.09, metalness: 0.15, roughness: 0.6 });
  const spot = (u: number, v: number) => [Math.cos(u * 2 * Math.PI) * HALF * v, Math.sin(u * 2 * Math.PI) * HALF * v] as const;
  const polar = (x: number, z: number): [number, number] => [Math.hypot(x, offset - z), Math.atan2(x, offset - z) / (2 * Math.PI) + 0.5];
  kit.inTheOpen(panels).sheet(panels, (u, v) => { const [x, z] = spot(u, v); return [x, surface(x, z), z]; }, 120, 24, (_, __, [x, , z]) => polar(x, z));
  kit.sheet(backs, (u, v) => { const [x, z] = spot(1 - u, v); return [x, surface(x, z) - 0.12, z]; }, 96, 16, (_, __, [x, , z]) => polar(x, z));

  // A space frame two layers deep
  const step = 6.25;
  const inside = (x: number, z: number) => Math.hypot(x, z) <= HALF * 1.004;
  const depth = (x: number, z: number) => 3.6 + 9.5 * Math.max(0, 1 - Math.hypot(x, z) / HALF);
  const upper = (x: number, z: number): Point => [x, surface(x, z) - 0.55, z];
  const lower = (x: number, z: number): Point => [x, surface(x, z) - 0.55 - depth(x, z), z];
  const bar = (a: Point, b: Point, w: number) => kit.bar(WHITE, a, b, w, w, { isOpen: true });
  for (let x = -HALF; x <= HALF; x += step) {
    for (let z = -HALF; z <= HALF; z += step) {
      if (!inside(x, z)) continue;
      bar(upper(x, z), lower(x, z), 0.3);
      const isEven = (Math.round(x / step) + Math.round(z / step)) % 2 === 0;
      for (const [dx, dz] of [[step, 0], [0, step]]) {
        if (!inside(x + dx, z + dz)) continue;
        bar(upper(x, z), upper(x + dx, z + dz), 0.3);
        bar(lower(x, z), lower(x + dx, z + dz), 0.36);
        bar(isEven ? lower(x, z) : upper(x, z), isEven ? upper(x + dx, z + dz) : lower(x + dx, z + dz), 0.24);
      }
      if (isEven && inside(x + step, z + step)) bar(lower(x, z), lower(x + step, z + step), 0.24);
    }
  }
  const edge = 72;
  for (let k = 0; k < edge; k++) {
    const [a, b] = [k, k + 1].map(i => spot(i / edge, 1));
    bar([a[0], surface(...a) - 0.3, a[1]], [b[0], surface(...b) - 0.3, b[1]], 0.3);
  }

  // The box between dish and axle: heavy members that fan out from both bearings
  for (const side of [-1, 1]) {
    const hub: Point = [side * 14, 0, 0];
    for (const [x, z] of [[12.5, -31.25], [12.5, -12.5], [12.5, 12.5], [12.5, 31.25], [25, -18.75], [25, 18.75], [31.25, 0]]) kit.bar(WHITE, hub, lower(side * x, z), 1.15, 1.3);
    kit.bar(WHITE, hub, lower(0, 0), 1);
    kit.bar(WHITE, lower(side * 25, -18.75), lower(side * 25, 18.75), 0.9);
    kit.bar(WHITE, lower(side * 12.5, -31.25), lower(side * 12.5, 31.25), 0.9);
    kit.pipe(LIGHT_GREY, [side * 11.5, 0, 0], [side * 18.4, 0, 0], 1.7, { sides: 28, isCapped: true });
  }
  for (const z of [-31.25, -12.5, 12.5, 31.25]) kit.bar(WHITE, lower(-25, z), lower(25, z), 0.8);
  kit.pipe(WHITE, [-15, 0, 0], [15, 0, 0], 1.2, { sides: 24 });

  // The great wheel: a box girder with a gear on its rim, and the counterweight in it
  const parts = 40;
  const wheel = (share: number, r: number, x: number): Point => [x, -Math.sin(share * Math.PI) * r, -Math.cos(share * Math.PI) * r];
  const plate = sheeted('#e6e8e6', { width: 2.4, height: 3 });
  for (let k = 0; k < parts; k++) {
    const [a, b] = [k / parts, (k + 1) / parts];
    kit.bar(plate, wheel(a, gear - 1.6, 0), wheel(b, gear - 1.6, 0), 2.6, 3.2, { up: wheel((a + b) / 2, 1, 0), isOpen: true });
    kit.bar(DARK_GREY, wheel(a, gear + 0.12, 0), wheel(b, gear + 0.12, 0), 0.9, 0.3, { up: wheel((a + b) / 2, 1, 0), isOpen: true });
  }
  for (let k = 0; k <= 10; k++) for (const x of [-1, 1]) kit.bar(WHITE, wheel(k / 10, gear - 3, x), [x * 11, 0, 0], 0.7, 0.9);
  for (const share of [0, 1]) for (const x of [-12.5, 12.5]) kit.bar(WHITE, wheel(share, gear - 1.5, 0), lower(x, share === 0 ? -31.25 : 31.25), 0.8);
  for (const share of [0.36, 0.5, 0.64]) kit.box(LIGHT_GREY, wheel(share, gear - 6, 0), [9, 5, 6.4]);

  // The arm: a tower beside the dish that leans over it to the focus
  const foot: Point = [0, vertex - 26, HALF + 3];
  const waist: Point = [0, vertex + 4, HALF + 12];
  const shoulder: Point = [0, vertex + focal * 0.72, HALF + 13];
  const head: Point = [0, vertex + focal + 3.5, offset + 4.5];
  kit.truss(WHITE, foot, waist, { width: 19, depth: 10, endWidth: 14, endDepth: 9.5, bays: 4, chord: 0.95, web: 0.5, isCrossed: true });
  kit.truss(WHITE, waist, shoulder, { width: 14, depth: 9.5, endWidth: 9, endDepth: 7.4, bays: 7, chord: 0.85, web: 0.42, isCrossed: true });
  kit.truss(WHITE, shoulder, head, { width: 9, depth: 7.4, endWidth: 6.4, endDepth: 5, bays: 4, chord: 0.7, web: 0.38, isCrossed: true });
  for (const side of [-1, 1]) {
    kit.bar(WHITE, [side * 14, 0, 0], [side * 9, foot[1], foot[2] - 4], 1.2, 1.4);
    for (const x of [9, 20]) kit.bar(WHITE, lower(side * x * 0.7, 43.75), [side * 8.4, foot[1] + 8 + x * 0.6, HALF + 1], 0.7);
    kit.bar(WHITE, lower(side * 25, 18.75), [side * 9, foot[1] + 2, HALF - 1], 0.8);
  }
  // Receivers stand on a turntable in the roof of their room; the second mirror hangs over them
  const room: Point = [0, vertex + focal - 11.5, offset + 1.6];
  kit.prism(sheeted('#e9ebe9', { width: 1.5, height: 4.6 }), rectangle(7.4, 7, [0, room[2]]), room[1] - 4.6, room[1], LIGHT_GREY);
  kit.underside(LIGHT_GREY, rectangle(7.4, 7, [0, room[2]]), room[1] - 4.6);
  for (const [x, , z] of ring(8, 2.1)) kit.pipe(GALVANISED, [x, room[1], room[2] + z], [x, room[1] + 1.5, room[2] + z], 0.24, { endRadius: 0.5, sides: 12 });
  kit.railing(WHITE, rectangle(7.2, 6.8, [0, room[2]]).map(([x, z]) => [x, room[1], z]), { isClosed: true });
  const mirror: Point = [0, vertex + focal + 1.4, offset - 0.6];
  const second = (sink: number) => (u: number, v: number): Point => {
    const [x, z] = [Math.cos(u * 2 * Math.PI) * v * 3.95, Math.sin(u * 2 * Math.PI) * v * 3.75];
    return [x, mirror[1] + 1.5 - (x * x + z * z) * 0.085 - z * 0.24 + sink, mirror[2] + z];
  };
  kit.sheet(WHITE, (u, v) => second(0)(1 - u, v), 36, 6).sheet(LIGHT_GREY, second(0.3), 36, 6);
  for (const x of [-2.4, 2.4]) kit.bar(WHITE, [x, mirror[1] + 1.2, mirror[2]], [x, head[1] + 1, head[2] - 1.5], 0.4);
  kit.deck(GALVANISED, WHITE, rectangle(7, 9, [0, offset + 2]), vertex + focal + 5.4);
  // A lift runs up the back of the arm
  kit.bar(GALVANISED, [4.4, waist[1], waist[2] + 5], [3.4, shoulder[1], shoulder[2] + 4], 0.5, 0.3);
  kit.box(painted('#dfe2e0'), [4, vertex + 12, HALF + 18.2], [2.2, 2.8, 2]);
  return kit;
}

function alidade(): Mount {
  const mount = newMount();
  const { fixed, turning } = mount;
  const { rail, axle } = SIZES;
  addTrack(fixed, { radius: rail, width: 5, height: 1.5, pivot: 5.4 });
  const corners = ring(4, rail, 6, Math.PI / 4);
  const storey = 9.6;
  const knees = corners.map(([x, y, z]) => [x * 0.985, y + storey, z * 0.985] as Point);
  corners.forEach((corner, k) => {
    const next = (k + 1) % 4;
    addBogie(turning, corner, 1.5, { wheels: 4, wheel: 1.5, body: 3.4 });
    turning.bar(WHITE, corner, corners[next], 1.7, 2).bar(WHITE, knees[k], knees[next], 1, 1.1);
    turning.bar(WHITE, corner, knees[k], 1.2);
    const bays = 6;
    for (let i = 0; i < bays; i++) {
      const [a, b] = [i / bays, (i + 1) / bays];
      const [low, high] = i % 2 ? [mix(corner, corners[next], b), mix(knees[k], knees[next], a)] : [mix(corner, corners[next], a), mix(knees[k], knees[next], b)];
      turning.bar(WHITE, low, high, 0.6, 0.6, { isOpen: true });
      turning.bar(WHITE, mix(corner, corners[next], b), mix(knees[k], knees[next], b), 0.5, 0.5, { isOpen: true });
    }
    turning.bar(WHITE, corner, [0, 6, 0], 1, 1.2);
  });
  turning.pipe(LIGHT_GREY, [0, 4, 0], [0, 8, 0], 3.4, { sides: 32, isCapped: true });
  // Two tall trusses rise from the corners to the bearings
  const bearing = 16.4;
  for (const side of [-1, 1]) {
    const own = knees.filter(([x]) => Math.sign(x) === side).sort((a, b) => a[2] - b[2]);
    const top: Point = [side * bearing, axle - 2.4, 0];
    const [front, back] = [mix(own[0], [top[0], top[1], -2.2], 1), mix(own[1], [top[0], top[1], 2.2], 1)];
    turning.bar(WHITE, own[0], front, 1.7, 1.9).bar(WHITE, own[1], back, 1.7, 1.9);
    const levels = [0.24, 0.5, 0.74];
    let [lastFront, lastBack] = [own[0], own[1]];
    for (const share of levels) {
      const [f, b] = [mix(own[0], front, share), mix(own[1], back, share)];
      const middle = mix(f, b, 0.5);
      turning.bar(WHITE, f, b, 0.85);
      for (const from of [lastFront, lastBack, mix(lastFront, lastBack, 0.5)]) turning.bar(WHITE, from, middle, 0.7);
      turning.bar(WHITE, mix(lastFront, lastBack, 0.5), f, 0.6).bar(WHITE, mix(lastFront, lastBack, 0.5), b, 0.6);
      // Across to the other side, below the wheel's path
      if (side > 0) for (const p of [f, b]) turning.bar(WHITE, p, [-p[0], p[1], p[2]], 0.75);
      turning.bar(WHITE, middle, [0, 6 + storey, 0], 0.55);
      [lastFront, lastBack] = [f, b];
    }
    turning.box(LIGHT_GREY, [side * bearing, axle - 1.2, 0], [4.4, 2.8, 5.6]);
    turning.pipe(WHITE, [side * (bearing - 1.7), axle, 0], [side * (bearing + 1.7), axle, 0], 2.3, { sides: 28, isCapped: true });
    turning.deck(GALVANISED, WHITE, rectangle(8, 10, [side * bearing, 0]), axle - 2.6);
  }
  turning.deck(GALVANISED, WHITE, rectangle(30, 12), 6 + storey + 0.6);
  addCabin(turning, [0, 7.2, 12], [16, 4.4, 8], { windows: 5 });
  addCabin(turning, [-8, 7.2, -12], [12, 3.6, 7], { windows: 3 });
  // Motors for the wheel
  for (const z of [-3.6, 0, 3.6]) turning.box(LIGHT_GREY, [0, 6 + storey + 1.6, z], [3.4, 1.8, 2.2]);
  turning.stair(GALVANISED, WHITE, [rail * 0.72 + 2.2, 7, 11], [rail * 0.68, 6 + storey, -3], 1);
  return mount;
}

export function buildGreenBank(): SteerableModel {
  const { fixed, turning } = alidade();
  return steerable({ fixed: fixed.build(), turning: turning.build(), tipping: dish().build(), axis: SIZES.axle, height: SIZES.height, radius: HALF });
}
