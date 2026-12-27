/**
 * FAST, the 500 m dish in a hollow of Guizhou. Published: a sphere of 300 m
 * radius, 4300 three-cornered panels with edges of about 11 m on a net of
 * cables, a ring beam on 50 columns, six towers on a circle 600 m across whose
 * tallest is 173.5 m, and a cabin of 10 m that hangs 140 m above the dish.
 */

import type { Point } from '../assembly';
import { Kit, mix } from '../kit';
import { addCabin } from '../mounts';
import type { HeightAt } from '../build-model';
import { CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, metal, trianglePanels, WHITE, type Surface } from '../surfaces';

const FAST = { radius: 250, sphere: 300, clearance: 4, towers: 300, tallest: 173.5, shortest: 100, cabin: 5, cabinAbove: 140, columns: 50 };

/**
 * The net divides the faces of an icosahedron, whose corner lies at the bottom
 * of the dish. 4300 panels on this part of the sphere make 31 steps along each edge.
 */
const STEPS = 31;

function addPanels(kit: Kit, bottom: number): void {
  const { radius, sphere } = FAST;
  const steepest = Math.asin(radius / sphere);
  // Unit vectors, straight down first, then the five next corners of the icosahedron
  const spread = Math.atan(2);
  const corner = (k: number): Point => [Math.sin(spread) * Math.cos((k * 2 * Math.PI) / 5), -Math.cos(spread), Math.sin(spread) * Math.sin((k * 2 * Math.PI) / 5)];
  const node = (sector: number, out: number, along: number): { place: Point; isInside: boolean } => {
    const [a, b] = [corner(sector), corner(sector + 1)];
    const w = [1 - out / STEPS, (out - along) / STEPS, along / STEPS];
    const raw: Point = [w[1] * a[0] + w[2] * b[0], -w[0] + w[1] * a[1] + w[2] * b[1], w[1] * a[2] + w[2] * b[2]];
    const polar = Math.acos(-raw[1] / Math.hypot(...raw));
    const heading = Math.atan2(raw[2], raw[0]);
    const held = Math.min(polar, steepest);
    const r = Math.sin(held) * sphere;
    return { place: [Math.cos(heading) * r, bottom + sphere * (1 - Math.cos(held)), Math.sin(heading) * r], isInside: polar < steepest - 1e-6 };
  };
  const tints = ['#d3d6d5', '#cbcfce', '#d9dbd9', '#d0d2cd', '#c6cbcb'].map(color => trianglePanels(color, 9.6, 0.14));
  kit.inTheOpen(tints[0]);
  let count = 0;
  const panel = (a: ReturnType<typeof node>, b: ReturnType<typeof node>, c: ReturnType<typeof node>) => {
    if (!a.isInside && !b.isInside && !c.isInside) return;
    const surface = tints[(count * 7 + ((count * count) >> 3)) % tints.length];
    count++;
    // Seen from above, and from the slope below
    kit.triangle(surface, a.place, c.place, b.place).triangle(surface, a.place, b.place, c.place);
  };
  for (let sector = 0; sector < 5; sector++) {
    // The first ring stays open: the cabin comes down through it for repairs
    for (let out = 1; out < STEPS; out++) {
      for (let along = 0; along <= out; along++) {
        panel(node(sector, out, along), node(sector, out + 1, along), node(sector, out + 1, along + 1));
        if (along < out) panel(node(sector, out, along), node(sector, out + 1, along + 1), node(sector, out, along + 1));
      }
    }
  }
}

const onCircle = (angle: number, r: number, y: number): Point => [Math.cos(angle) * r, y, Math.sin(angle) * r];

/** The ring beam: a girder of pipes 11 m wide, on lattice columns that reach down to the hills. */
function addRing(kit: Kit, rim: number, heightAt: HeightAt): void {
  const { radius, columns } = FAST;
  const [inner, outer, low, high] = [radius + 1, radius + 12, rim - 4.4, rim + 1.1];
  const bays = columns * 4;
  for (let k = 0; k < bays; k++) {
    const [a, b] = [(k / bays) * 2 * Math.PI, ((k + 1) / bays) * 2 * Math.PI];
    const middle = (a + b) / 2;
    for (const [r, y] of [[inner, low], [outer, low], [inner, high], [outer, high]]) kit.bar(WHITE, onCircle(a, r, y), onCircle(b, r, y), 0.5, 0.5, { isOpen: true });
    for (const r of [inner, outer]) kit.bar(WHITE, onCircle(a, r, low), onCircle(middle, r, high), 0.3, 0.3, { isOpen: true }).bar(WHITE, onCircle(middle, r, high), onCircle(b, r, low), 0.3, 0.3, { isOpen: true });
    for (const y of [low, high]) kit.bar(WHITE, onCircle(a, inner, y), onCircle(a, outer, y), 0.3, 0.3, { isOpen: true });
    kit.bar(WHITE, onCircle(a, inner, high), onCircle(b, outer, high), 0.24, 0.24, { isOpen: true });
    kit.bar(WHITE, onCircle(a, inner, low), onCircle(a, outer, high), 0.24, 0.24, { isOpen: true });
  }
  // A walkway with railings runs along the top
  kit.shell(GALVANISED, [[inner + 5.6, high + 0.3], [inner + 3.6, high + 0.3]], { sides: bays });
  for (const r of [inner + 3.6, inner + 5.6]) kit.chain(WHITE, Array.from({ length: bays }, (_, k) => onCircle((k / bays) * 2 * Math.PI, r, high + 1.4)), 0.07, true);
  for (let k = 0; k < columns; k++) {
    const angle = (k / columns) * 2 * Math.PI;
    const [x, , z] = onCircle(angle, radius + 6.5, 0);
    const ground = heightAt(x, -z);
    const tall = low - ground;
    if (tall < 1) continue;
    kit.truss(WHITE, [x, ground - 1.5, z], [x, low, z], { width: 5, depth: 2.4, bays: Math.max(1, Math.round(tall / 5)), chord: 0.55, web: 0.26, isCrossed: true, up: [Math.cos(angle), 0, Math.sin(angle)] });
    kit.box(CONCRETE, [x, ground - 0.6, z], [7, 2.4, 7], -angle);
  }
}

const STEEL_PIPE: Surface = metal('#aeb6b9');

function addTower(kit: Kit, [x, ground, z]: Point, height: number): void {
  const heading = Math.atan2(z, x);
  const [foot, head] = [height * 0.155, 5];
  kit.at([x, ground, z], -heading, tower => {
    const bays = Math.max(7, Math.round(height / 13));
    const corners = (share: number): Point[] => {
      const half = (foot + (head - foot) * share ** 0.86) / 2;
      const y = height * share;
      return [[-half, y, -half], [half, y, -half], [half, y, half], [-half, y, half]];
    };
    for (const [cx, , cz] of corners(0)) tower.box(CONCRETE, [cx, -1, cz], [4.4, 5, 4.4]);
    for (let k = 0; k < bays; k++) {
      const [low, high] = [corners(k / bays), corners((k + 1) / bays)];
      low.forEach((p, i) => {
        const next = (i + 1) % 4;
        const top = mix(high[i], high[next], 0.5);
        tower.pipe(STEEL_PIPE, p, high[i], 0.55 - 0.25 * (k / bays), { sides: 8 });
        tower.bar(STEEL_PIPE, high[i], high[next], 0.42, 0.42, { isOpen: true });
        tower.bar(STEEL_PIPE, p, top, 0.36, 0.36, { isOpen: true }).bar(STEEL_PIPE, low[next], top, 0.36, 0.36, { isOpen: true });
        tower.bar(STEEL_PIPE, mix(p, top, 0.5), mix(p, high[i], 0.5), 0.2, 0.2, { isOpen: true }).bar(STEEL_PIPE, mix(low[next], top, 0.5), mix(low[next], high[next], 0.5), 0.2, 0.2, { isOpen: true });
      });
      tower.bar(STEEL_PIPE, high[0], high[2], 0.2, 0.2, { isOpen: true });
    }
    // Pulley house and crane on top
    tower.deck(GALVANISED, WHITE, [[-4, 4], [4, 4], [4, -4], [-4, -4]], height);
    tower.pipe(DARK_GREY, [-3.4, height + 1.2, -0.4], [-3.4, height + 1.2, 0.4], 1.1, { sides: 20, isCapped: true });
    tower.truss(STEEL_PIPE, [0, height, 0], [0, height + 5, 0], { width: 2.6, endWidth: 1.4, bays: 2, chord: 0.2 });
    addCabin(tower, [foot * 0.5 + 7, -1, 0], [7, 4, 9], { turn: Math.PI / 2, windows: 2 });
  });
}

/** The receivers' cabin with its six legs, held by six cables from the towers. */
function addCabinOnCables(kit: Kit, y: number, tops: readonly Point[]): void {
  const { cabin } = FAST;
  kit.shell(WHITE, [[2.2, y - 2], [cabin, y - 0.8], [cabin, y + 1.6], [cabin * 0.7, y + 2.6], [0, y + 3]], { sides: 30 });
  kit.shell(LIGHT_GREY, [[0, y - 2], [2.2, y - 2]], { sides: 30 });
  const platform = y - 5.2;
  for (let k = 0; k < 6; k++) {
    const [a, b] = [((k + (k % 2 ? 0.72 : 0.28)) / 6) * 2 * Math.PI, ((k + (k % 2 ? 0.1 : 0.9)) / 6) * 2 * Math.PI];
    kit.pipe(GALVANISED, onCircle(a, 2.9, y - 1.6), onCircle(b, 1.7, platform + 0.4), 0.1, { sides: 8 });
  }
  kit.pipe(LIGHT_GREY, [0, platform, 0], [0, platform + 0.5, 0], 2, { sides: 24, isCapped: true });
  kit.pipe(WHITE, [0, platform - 1.4, 0], [0, platform, 0], 1.1, { sides: 20, isCapped: true });
  for (const top of tops) {
    const heading = Math.atan2(top[2], top[0]);
    const hold = onCircle(heading, cabin, y + 0.6);
    const points = Array.from({ length: 17 }, (_, k): Point => {
      const share = k / 16;
      const [px, py, pz] = mix(hold, [top[0], top[1] + 1.4, top[2]], share);
      return [px, py - 5 * 4 * share * (1 - share), pz];
    });
    // Cables are thinner than a pixel from afar, so they are drawn a little too thick
    kit.chain(DARK_GREY, points, 0.16);
    // The curtain of wires for power and data that slides along each cable
    for (let k = 1; k < 15; k++) kit.bar(DARK_GREY, points[k], [points[k][0], points[k][1] - 1.6, points[k][2]], 0.07, 0.07, { isOpen: true });
  }
}

export function buildFast(heightAt: HeightAt) {
  const { radius, sphere, clearance, towers, tallest, shortest, cabinAbove } = FAST;
  const bottom = heightAt(0, 0) + clearance;
  const rim = bottom + sphere - Math.sqrt(sphere ** 2 - radius ** 2);
  const [dish, frame] = [new Kit(), new Kit()];
  addPanels(dish, bottom);
  addRing(frame, rim, heightAt);
  // The towers' tops are level, though they stand on hills of different heights
  const feet = Array.from({ length: 6 }, (_, k) => {
    const [x, , z] = onCircle((k * Math.PI) / 3, towers, 0);
    return [x, heightAt(x, -z), z] as Point;
  });
  const top = Math.min(...feet.map(([, ground]) => ground)) + tallest;
  const tops = feet.map(([x, ground, z]): Point => {
    const height = Math.max(shortest, top - ground);
    addTower(frame, [x, ground, z], height);
    return [x, ground + height, z];
  });
  addCabinOnCables(frame, bottom + cabinAbove, tops);
  // The dock at the bottom, where the cabin is lowered for work
  frame.pipe(CONCRETE, [0, bottom - clearance - 2, 0], [0, bottom - clearance + 0.6, 0], 9, { sides: 40, isCapped: true });
  const group = dish.build();
  group.add(frame.build());
  return group;
}
