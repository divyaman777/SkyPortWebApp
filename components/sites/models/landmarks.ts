/** Telescopes that exist only once, built from their published measurements. */

import * as THREE from 'three';
import { Assembly, CONCRETE, DARK, GREY, midpoint, paint, ring, STEEL, WHITE, type Point } from './assembly';
import type { SteerableModel } from './dish';

const PANELS = paint('#eef0ef', { roughness: 0.5, bothSides: true });
const GREY_PANELS = paint('#b4b9bb', { roughness: 0.55, metalness: 0.35, bothSides: true });

function steerable(fixed: THREE.Group, turning: THREE.Group, tipping: THREE.Group, axis: number, height: number, radius: number): SteerableModel {
  const object = new THREE.Group();
  const head = new THREE.Group();
  tipping.position.y = axis;
  head.add(turning, tipping);
  object.add(fixed, head);
  const model: SteerableModel = {
    object, height, radius,
    aim(azimuth, elevation) {
      head.rotation.y = -azimuth;
      tipping.rotation.x = elevation - Math.PI / 2;
    },
  };
  model.aim(0, Math.PI / 3);
  return model;
}

function addRail(build: Assembly, radius: number, width: number): void {
  build.lathe(CONCRETE, [[radius - width, -0.5], [radius - width, 0.8], [radius + width, 0.8], [radius + width, -0.5]], [0, 0, 0], 96);
  build.lathe(STEEL, [[radius - 0.35, 0.8], [radius - 0.35, 1], [radius + 0.35, 1], [radius + 0.35, 0.8]], [0, 0, 0], 96);
}

// ─── Green Bank ──────────────────────────────────────────────

/** Its dish is a piece of a 208 m paraboloid that starts 4 m from the middle, so nothing stands in the way. */
const GBT = { focal: 60, across: 100, offset: 54, axis: 48.3, vertex: 33, track: 64, gear: 30, height: 148 };

export function buildGreenBank(): SteerableModel {
  const { focal, across, offset, axis, vertex, track, gear } = GBT;
  const half = across / 2;
  // z runs from the feed arm's side (+) to the far edge (-); the parent's axis is at z = offset
  const surface = (x: number, z: number): number => vertex + (x * x + (offset - z) ** 2) / (4 * focal);
  const inside = (x: number, z: number): boolean => x * x + z * z <= half * half * 1.001;

  const dish = new Assembly();
  const [rings, around] = [18, 72];
  const [positions, indices]: number[][] = [[], []];
  for (let i = 0; i <= rings; i++) {
    for (let k = 0; k <= around; k++) {
      const [r, angle] = [(half * i) / rings, (k / around) * 2 * Math.PI];
      const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
      positions.push(x, surface(x, z), z);
      if (i < rings && k < around) {
        const a = i * (around + 1) + k;
        indices.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
      }
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  dish.add(PANELS, shell);

  // Box trusses under the dish, 10 m apart both ways
  const step = 10;
  const depth = (x: number, z: number) => 4 + 9 * Math.max(0, 1 - Math.hypot(x, z) / half);
  const upper = (x: number, z: number): Point => [x, surface(x, z) - 0.7, z];
  const lower = (x: number, z: number): Point => [x, surface(x, z) - 0.7 - depth(x, z), z];
  for (let x = -half; x <= half; x += step) {
    for (let z = -half; z <= half; z += step) {
      if (!inside(x, z)) continue;
      dish.beam(WHITE, upper(x, z), lower(x, z), 0.4);
      for (const [dx, dz] of [[step, 0], [0, step]]) {
        if (!inside(x + dx, z + dz)) continue;
        dish.beam(WHITE, upper(x, z), upper(x + dx, z + dz), 0.42);
        dish.beam(WHITE, lower(x, z), lower(x + dx, z + dz), 0.46);
        dish.beam(WHITE, lower(x, z), upper(x + dx, z + dz), 0.3);
      }
    }
  }
  // From the dish down to the axle
  for (const x of [-15, 15]) {
    for (const z of [-20, 0, 20]) dish.beam(WHITE, [x, 0, 0], lower(x, z), 1.2);
    dish.beam(WHITE, [x, 0, 0], lower(-x * 0.7, 0), 0.8);
  }
  dish.tube(GREY, [-19, 0, 0], [19, 0, 0], 1.2, 1.2, 20);
  for (const x of [-2.5, 2.5]) {
    const at = (k: number): Point => [x, Math.sin(-Math.PI * k / 28) * gear, Math.cos(-Math.PI * k / 28) * gear];
    for (let k = 0; k < 28; k++) {
      dish.beam(WHITE, at(k), at(k + 1), 0.9);
      if (k % 4 === 2) dish.beam(WHITE, [x, 0, 0], at(k), 0.6);
    }
  }
  dish.box(GREY, [0, -gear * 0.75, 0], [12, 8, 14]);

  // The arm: straight up beside the dish, then out over it to the focus
  const foot: Point = [0, -2, half + 9];
  const shoulder: Point = [0, vertex + focal * 0.62, half + 13];
  const tip: Point = [0, vertex + focal + 4, offset - 1];
  const truss = (from: Point, to: Point, w0: number, w1: number, bays: number) => {
    const corners = (share: number): Point[] => {
      const [x, y, z] = midpoint(from, to, share);
      const w = (w0 + (w1 - w0) * share) / 2;
      return [[x - w, y, z - w], [x + w, y, z - w], [x + w, y, z + w], [x - w, y, z + w]];
    };
    for (let k = 0; k < bays; k++) {
      const [a, b] = [corners(k / bays), corners((k + 1) / bays)];
      a.forEach((p, i) => {
        dish.beam(WHITE, p, b[i], 0.62).beam(WHITE, b[i], b[(i + 1) % 4], 0.42).beam(WHITE, p, b[(i + 1) % 4], 0.34);
      });
    }
  };
  truss(foot, shoulder, 11, 9, 9);
  truss(shoulder, tip, 9, 5, 4);
  for (const x of [-12, 12]) dish.beam(WHITE, [x, 0, 12], [x * 0.4, foot[1], foot[2] - 5], 1.1).beam(WHITE, lower(x, 40), [x * 0.4, 14, foot[2] - 5], 0.7);
  // Receiver room below the 8 m second mirror
  dish.box(paint('#dfe3e3'), [0, vertex + focal * 0.78, offset + 3], [7, 5, 7]);
  dish.add(WHITE, new THREE.SphereGeometry(5.4, 28, 10, 0, 2 * Math.PI, 0, 0.84), new THREE.Matrix4().makeRotationX(-0.5).setPosition(0, vertex + focal + 0.2, offset - 2.4));

  const turning = new Assembly();
  const corner = (track / 2) * Math.SQRT1_2;
  const corners: Point[] = [[-corner, 6, -corner], [corner, 6, -corner], [corner, 6, corner], [-corner, 6, corner]];
  corners.forEach((c, k) => {
    const next = corners[(k + 1) % 4];
    turning.beam(WHITE, c, next, 2.6);
    turning.box(DARK, [c[0], 2.6, c[2]], [2.4, 3.4, 8], Math.atan2(c[0], c[2]) + Math.PI / 2);
    turning.box(WHITE, [c[0], 5, c[2]], [4, 2.4, 6], Math.atan2(c[0], c[2]) + Math.PI / 2);
  });
  turning.beam(WHITE, corners[0], corners[2], 1.6).beam(WHITE, corners[1], corners[3], 1.6);
  for (const side of [-1, 1]) {
    const top: Point = [side * 17, axis, 0];
    const [front, back] = side < 0 ? [corners[0], corners[3]] : [corners[1], corners[2]];
    turning.beam(WHITE, front, top, 2).beam(WHITE, back, top, 2);
    turning.beam(WHITE, midpoint(front, back), top, 1.3);
    for (const share of [0.33, 0.66]) {
      turning.beam(WHITE, midpoint(front, top, share), midpoint(back, top, share), 1);
      turning.beam(WHITE, midpoint(front, top, share - 0.33), midpoint(back, top, share), 0.6);
    }
    turning.box(GREY, [side * 17, axis, 0], [3.4, 4, 4.4]);
  }
  for (const share of [0.5]) turning.beam(WHITE, midpoint(corners[0], [-17, axis, 0], share), midpoint(corners[1], [17, axis, 0], share), 1).beam(WHITE, midpoint(corners[3], [-17, axis, 0], share), midpoint(corners[2], [17, axis, 0], share), 1);
  const fixed = new Assembly();
  addRail(fixed, track / 2, 1.9);
  fixed.tube(CONCRETE, [0, -1, 0], [0, 3, 0], 5, 5, 32);
  return steerable(fixed.build(), turning.build(), dish.build(), axis, GBT.height, half);
}

// ─── Lovell ──────────────────────────────────────────────────

const LOVELL = { diameter: 76.2, focal: 22.9, axis: 50.5, height: 89, track: 107.5, wheel: 38.5 };

export function buildLovell(): SteerableModel {
  const { diameter, focal, axis, track, wheel } = LOVELL;
  const r = diameter / 2;
  const depth = (radius: number) => (radius * radius) / (4 * focal);
  const vertex = -depth(r) * 0.72; // the bowl hangs between the towers, its rim just above the axle
  const bowl = new Assembly();
  const profile = Array.from({ length: 17 }, (_, k) => (r * k) / 16).map(x => [x, vertex + depth(x)] as const);
  bowl.lathe(PANELS, profile, [0, 0, 0], 96);
  const under = (x: number) => vertex + depth(x) - 3.4 * (1 - (x / r) ** 2) - 0.5;
  const ribs = 32;
  ring(ribs, 1).forEach(([x, , z], k) => {
    const [nx, , nz] = ring(ribs, 1)[(k + 1) % ribs];
    for (let i = 0; i < 6; i++) {
      const [r0, r1] = [(r * i) / 6, (r * (i + 1)) / 6];
      bowl.beam(WHITE, [x * r0, under(r0), z * r0], [x * r1, under(r1), z * r1], 0.5);
      bowl.beam(WHITE, [x * r1, under(r1), z * r1], [x * r1, vertex + depth(r1), z * r1], 0.3);
      if (i > 0) bowl.beam(WHITE, [x * r0, under(r0), z * r0], [nx * r0, under(r0), nz * r0], 0.34);
    }
  });
  bowl.lathe(WHITE, [[r, vertex + depth(r) - 1.2], [r + 0.5, vertex + depth(r) - 0.6], [r, vertex + depth(r)]], [0, 0, 0], 96);
  // One mast in the middle carries the receiver
  bowl.lattice(WHITE, [0, vertex, 0], focal * 0.86, 3, 1.5, 7, 0.26);
  bowl.tube(WHITE, [0, vertex + focal * 0.86, 0], [0, vertex + focal * 1.05, 0], 1.3, 1.3, 16);
  // The bicycle wheel that carries part of the weight
  for (const x of [-3, 3]) {
    const steps = 34;
    const at = (k: number, radius: number): Point => [x, Math.sin(-Math.PI * k / steps) * radius, Math.cos(-Math.PI * k / steps) * radius];
    for (let k = 0; k < steps; k++) {
      bowl.beam(WHITE, at(k, wheel), at(k + 1, wheel), 0.9);
      if (k % 2 === 0) bowl.beam(WHITE, at(k, wheel), at(k + 1, wheel * 0.93), 0.4);
      bowl.beam(WHITE, at(k, wheel * 0.93), at(k + 1, wheel * 0.93), 0.5);
    }
  }
  for (const side of [-1, 1]) bowl.tube(GREY, [side * (r - 1), 0, 0], [side * (r + 6), 0, 0], 1.6, 1.6, 20);

  const turning = new Assembly();
  const x = r + 5;
  const base = 4;
  for (const side of [-1, 1]) {
    // Each tower is a tall pyramid of lattice under one bearing
    const spread = 17;
    const levels = 6;
    const corners = (level: number): Point[] => {
      const share = level / levels;
      const [w, d] = [6 - 2.5 * share, spread * (1 - share) + 3 * share];
      return [[side * x - w, base + (axis - base) * share, -d], [side * x + w, base + (axis - base) * share, -d], [side * x + w, base + (axis - base) * share, d], [side * x - w, base + (axis - base) * share, d]];
    };
    for (let level = 0; level < levels; level++) {
      const [a, b] = [corners(level), corners(level + 1)];
      a.forEach((p, k) => {
        const n = (k + 1) % 4;
        turning.beam(WHITE, p, b[k], 1).beam(WHITE, b[k], b[n], 0.6).beam(WHITE, p, b[n], 0.42).beam(WHITE, a[n], b[k], 0.42);
      });
    }
    turning.box(GREY, [side * x, axis, 0], [6, 5, 6]);
    turning.box(WHITE, [side * x, axis - 8, 0], [7.5, 5, 9]);
    for (const z of [-spread, spread]) turning.box(DARK, [side * x, 2, z], [3, 3, 10]);
    turning.beam(WHITE, [side * x, base, -spread], [side * x, base, spread], 2.2);
  }
  // Girders at ground level join the two towers
  for (const z of [-10, 10]) {
    for (const y of [base, base + 6]) turning.beam(WHITE, [-x, y, z], [x, y, z], 1);
    for (let k = 0; k < 12; k++) turning.beam(WHITE, [-x + (2 * x * k) / 12, k % 2 ? base : base + 6, z], [-x + (2 * x * (k + 1)) / 12, k % 2 ? base + 6 : base, z], 0.5);
  }
  turning.box(WHITE, [0, base + 5, 0], [18, 7, 14]);
  const fixed = new Assembly();
  addRail(fixed, track / 2 - 1, 1);
  addRail(fixed, track / 2 - 9.5, 1);
  return steerable(fixed.build(), turning.build(), bowl.build(), axis, LOVELL.height, r);
}

// ─── FAST ────────────────────────────────────────────────────

const FAST = { radius: 250, sphere: 300, clearance: 5, towerCircle: 300, tallest: 173.5, shortest: 100, cabinAbove: 140, cabin: 10 };

/** The bowl rests on the lowest point of the hollow, at the origin; `heightAt(east, north)` gives the hills around it. */
export function buildFast(heightAt: (east: number, north: number) => number): THREE.Group {
  const build = new Assembly();
  const { radius, sphere, clearance } = FAST;
  const bottom = heightAt(0, 0) + clearance;
  const bowl = (r: number) => bottom + sphere - Math.sqrt(sphere * sphere - r * r);
  // Triangular panels of 11 m: rings of the bowl with seams both ways
  const profile = Array.from({ length: 29 }, (_, k) => (radius * k) / 28).map(r => [r, bowl(r)] as const);
  build.lathe(GREY_PANELS, profile, [0, 0, 0], 144);
  const seams = paint('#7f8689', { roughness: 0.7 });
  const onBowl = (r: number, angle: number): Point => [Math.cos(angle) * r, bowl(r) + 0.25, Math.sin(angle) * r];
  const rows = 23;
  for (let row = 1; row < rows; row++) {
    const [r0, r1] = [(radius * row) / rows, (radius * (row + 1)) / rows];
    const count = Math.max(6, Math.round((2 * Math.PI * r0) / 33) * 3);
    for (let k = 0; k < count; k++) {
      const [a, b] = [(k / count) * 2 * Math.PI, ((k + 1) / count) * 2 * Math.PI];
      build.beam(seams, onBowl(r0, a), onBowl(r0, b), 0.3);
      build.beam(seams, onBowl(r0, a), onBowl(r1, (a + b) / 2), 0.3).beam(seams, onBowl(r0, b), onBowl(r1, (a + b) / 2), 0.3);
    }
  }
  const rim = bowl(radius);
  // The ring beam on its columns
  build.lathe(WHITE, [[radius, rim - 3], [radius + 11, rim - 3], [radius + 11, rim + 1.5], [radius, rim + 1.5], [radius, rim - 3]], [0, 0, 0], 144);
  ring(50, radius + 5.5).forEach(([x, , z]) => {
    const ground = heightAt(x, -z);
    if (ground < rim - 4) build.tube(WHITE, [x, ground - 2, z], [x, rim - 3, z], 1.1, 0.9, 10);
  });
  // Six towers whose tops are level, though they stand on hills of different heights
  const feet = ring(6, FAST.towerCircle, 0, -Math.PI / 3).map(([x, , z]) => ({ x, z, ground: heightAt(x, -z) }));
  const top = Math.min(...feet.map(({ ground }) => ground)) + FAST.tallest;
  const cabinY = bottom + FAST.cabinAbove;
  for (const { x, z, ground } of feet) {
    const height = Math.max(FAST.shortest, top - ground);
    build.lattice(WHITE, [x, ground - 2, z], height + 2, 26, 5, Math.round(height / 11), 1);
    build.beam(DARK, [x, ground + height, z], [(x / FAST.towerCircle) * 5, cabinY, (z / FAST.towerCircle) * 5], 0.5);
  }
  build.tube(WHITE, [0, cabinY - 3, 0], [0, cabinY + 2, 0], FAST.cabin / 2, FAST.cabin / 2, 24);
  build.tube(GREY, [0, cabinY - 6, 0], [0, cabinY - 3, 0], 1.6, 3, 20);
  return build.build();
}

// ─── CHIME ───────────────────────────────────────────────────

const CHIME = { length: 100, width: 20, focal: 5, spacing: 22, count: 4, foot: 0.7 };

export function buildChime(): THREE.Group {
  const build = new Assembly();
  const { length, width, focal, spacing, count, foot } = CHIME;
  const mesh = paint('#aab1b4', { roughness: 0.4, metalness: 0.6, opacity: 0.72, bothSides: true });
  const steps = 14;
  const height = (x: number) => foot + (x * x) / (4 * focal);
  for (let k = 0; k < count; k++) {
    const centre = (k - (count - 1) / 2) * spacing;
    const [positions, indices]: number[][] = [[], []];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps - 0.5) * width;
      positions.push(centre + x, height(x), -length / 2, centre + x, height(x), length / 2);
      if (i < steps) indices.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    const trough = new THREE.BufferGeometry();
    trough.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    trough.setIndex(indices);
    trough.computeVertexNormals();
    build.add(mesh, trough);
    for (let z = -length / 2; z <= length / 2; z += 5) {
      for (let i = 0; i < steps; i++) {
        const [x0, x1] = [(i / steps - 0.5) * width, ((i + 1) / steps - 0.5) * width];
        build.beam(STEEL, [centre + x0, height(x0) - 0.15, z], [centre + x1, height(x1) - 0.15, z], 0.16);
      }
      for (const x of [-10, -6, 6, 10]) build.beam(STEEL, [centre + x, -0.5, z], [centre + x, height(x) - 0.2, z], 0.2);
      build.beam(STEEL, [centre - 10, height(10), z], [centre + 10, height(10), z], 0.18);
      build.beam(STEEL, [centre - 10, 0.2, z], [centre - 6, height(6) - 0.2, z], 0.12).beam(STEEL, [centre + 10, 0.2, z], [centre + 6, height(6) - 0.2, z], 0.12);
    }
    // The walkway along the focal line, where 256 receivers hang
    build.box(GREY, [centre, foot + focal + 0.35, 0], [1.1, 0.3, length]);
    for (const side of [-0.5, 0.5]) build.beam(STEEL, [centre + side, foot + focal + 1.5, -length / 2], [centre + side, foot + focal + 1.5, length / 2], 0.07);
  }
  return build.build();
}

// ─── RATAN-600 ───────────────────────────────────────────────

const RATAN = { diameter: 576, elements: 895, width: 2, height: 11.4 };

/** The great ring of 895 panels, each of which tips on its own. */
export function buildRatan(): THREE.Group {
  const build = new Assembly();
  const { diameter, elements, width, height } = RATAN;
  const panel = paint('#dfe3e4', { roughness: 0.4, metalness: 0.3 });
  const r = diameter / 2;
  const tilt = 0.3;
  for (let k = 0; k < elements; k++) {
    const angle = (k / elements) * 2 * Math.PI;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const place = new THREE.Matrix4().makeTranslation(x * r, 1 + (height / 2) * Math.cos(tilt), z * r)
      .multiply(new THREE.Matrix4().makeRotationY(-angle - Math.PI / 2))
      .multiply(new THREE.Matrix4().makeRotationX(-tilt));
    build.add(panel, new THREE.BoxGeometry(width * 0.95, height, 0.18), place);
    build.beam(GREY, [x * r, 1 + height * 0.45, z * r], [x * (r + 4.6), 0, z * (r + 4.6)], 0.24);
  }
  return build.build();
}
