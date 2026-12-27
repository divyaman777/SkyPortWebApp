/**
 * reflector.ts
 *
 * The part of a radio telescope that tips: a paraboloid of panels, the
 * framework behind it, the legs over it and what sits at the focus. Everything
 * is drawn pointing straight up, with the axle at the origin and `vertex` the
 * height of the dish's lowest point above it.
 */

import type { Point } from './assembly';
import { mix, type Kit } from './kit';
import { DARK_GREY, GALVANISED, LIGHT_GREY, reflectorPanels, sheeted, WHITE, type PanelRings, type Surface } from './surfaces';

export interface Bowl {
  /** Radius of the rim, metres. */
  radius: number;
  focal: number;
  vertex: number;
}

export const depthAt = (r: number, focal: number): number => (r * r) / (4 * focal);
export const surfaceAt = ({ focal, vertex }: Bowl, r: number): number => vertex + depthAt(r, focal);
const around = (angle: number, r: number, y: number): Point => [Math.cos(angle) * r, y, Math.sin(angle) * r];

/** Panels in rings of equal depth, halved towards the middle where they would become slivers. */
export function panelRings(radius: number, rings: number, outermost: number, { hole = 0, ...finish }: { hole?: number } & Partial<PanelRings> = {}): PanelRings {
  const edges = Array.from({ length: rings }, (_, k) => hole + ((radius - hole) * (k + 1)) / rings);
  const widest = (2 * Math.PI * radius) / outermost;
  const counts = edges.map(edge => {
    let count = outermost;
    while (count % 2 === 0 && (2 * Math.PI * edge) / count < widest * 0.56) count /= 2;
    return count;
  });
  return { edges, counts, ...finish };
}

export interface MirrorShape {
  panels: PanelRings;
  color?: string;
  back?: string;
  /** Radius of the opening in the middle. */
  hole?: number;
  sides?: number;
  /** Beyond this radius the panels give way to a net or to perforated sheets. */
  solidTo?: number;
  net?: Surface;
}

/** The mirror itself: panels in front, their stiffened backs behind. */
export function addMirror(kit: Kit, bowl: Bowl, { panels, color = '#eff0ee', back = '#c9cdcc', hole = 0, sides = 96, solidTo = bowl.radius, net }: MirrorShape): void {
  const steps = Math.max(8, Math.min(20, Math.round(sides / 6)));
  const radii = Array.from({ length: steps + 1 }, (_, k) => hole + ((solidTo - hole) * k) / steps);
  const thickness = Math.max(0.02, bowl.radius * 0.0022);
  const front = radii.map(r => [r, surfaceAt(bowl, r)] as const);
  const mirror = reflectorPanels(color, panels);
  kit.inTheOpen(mirror).shell(mirror, front, { sides, isPolar: true, isInside: true });
  kit.shell(reflectorPanels(back, { ...panels, seam: (panels.seam ?? 0.02) * 2.4, metalness: 0.15, roughness: 0.6 }), radii.map(r => [r, surfaceAt(bowl, r) - thickness] as const), { sides, isPolar: true });
  if (net) {
    const outer = Array.from({ length: 7 }, (_, k) => solidTo + ((bowl.radius - solidTo) * k) / 6);
    kit.inTheOpen(net).shell(net, outer.map(r => [r, surfaceAt(bowl, r)] as const), { sides, isInside: true });
  }
  const rim = surfaceAt(bowl, bowl.radius);
  kit.shell(LIGHT_GREY, [[bowl.radius, rim - thickness], [bowl.radius, rim]], { sides });
}

export interface FrameworkShape {
  ribs: number;
  /** Bays from the hub to the rim. */
  bays: number;
  hub: number;
  /** Of the trusses at the hub and at the rim, metres. */
  depth: number;
  rimDepth?: number;
  /** Width of the main bars. */
  bar: number;
  steel?: Surface;
  /** Crossed bars between the ribs. */
  isBraced?: boolean;
  /** Sheets that hide the framework from wind and Sun. */
  cladding?: Surface;
  /** Radius out to which the cladding reaches. */
  cladTo?: number;
}

/** Trusses from the hub to the rim, tied by hoops: what one sees from behind. */
export function addFramework(kit: Kit, bowl: Bowl, shape: FrameworkShape): void {
  const { ribs, bays, hub, depth, rimDepth = depth * 0.1, bar, steel = WHITE, isBraced = true, cladding, cladTo = bowl.radius } = shape;
  const gap = bar * 1.2;
  const share = (r: number) => (r - hub) / (bowl.radius - hub);
  const over = (r: number) => surfaceAt(bowl, r) - gap;
  const under = (r: number) => over(r) - rimDepth - (depth - rimDepth) * (1 - share(r)) ** 0.9;
  const radii = Array.from({ length: bays + 1 }, (_, k) => hub + ((bowl.radius * 0.995 - hub) * k) / bays);
  const step = (2 * Math.PI) / ribs;
  const isHidden = (r: number) => cladding !== undefined && r < cladTo - 0.01;
  for (let i = 0; i < ribs; i++) {
    const angle = i * step;
    const low = (k: number, turn = angle) => around(turn, radii[k], under(radii[k]));
    const high = (k: number, turn = angle) => around(turn, radii[k], over(radii[k]));
    for (let k = 0; k <= bays; k++) {
      if (isHidden(radii[k])) continue;
      const width = bar * (1.25 - 0.5 * (k / bays));
      kit.bar(steel, low(k), high(k), width * 0.7, width * 0.7, { isOpen: true });
      kit.bar(steel, low(k), low(k, angle + step), width * 0.8, width * 0.8, { isOpen: true });
      if (k % 2 === 0 || k === bays) kit.bar(steel, high(k), high(k, angle + step), width * 0.7, width * 0.7, { isOpen: true });
      if (k === bays) continue;
      kit.bar(steel, low(k), low(k + 1), width, width, { isOpen: true });
      kit.bar(steel, high(k), high(k + 1), width * 0.8, width * 0.8, { isOpen: true });
      kit.bar(steel, low(k), high(k + 1), width * 0.65, width * 0.65, { isOpen: true });
      if (!isBraced) continue;
      const [from, to] = (i + k) % 2 === 0 ? [low(k), low(k + 1, angle + step)] : [low(k, angle + step), low(k + 1)];
      kit.bar(steel, from, to, width * 0.55, width * 0.55, { isOpen: true });
    }
  }
  if (cladding) {
    const covered = radii.filter(r => r <= cladTo + 0.01);
    kit.shell(cladding, covered.map(r => [r, under(r) - bar * 0.4] as const), { sides: Math.max(48, ribs * 2) });
    const last = covered[covered.length - 1];
    kit.shell(cladding, [[last, under(last) - bar * 0.4], [last, over(last)]], { sides: Math.max(48, ribs * 2) });
  }
}

export interface FocusShape {
  legs: 3 | 4;
  /** Distance from the middle where the legs stand on the dish. */
  foot: number;
  /** Diameter of the second mirror and the height of its lowest point above the dish's. */
  mirror: number;
  mirrorHeight: number;
  /** Width of a leg; 'tube' legs are plain, 'lattice' ones two rails or a small truss. */
  leg: number;
  kind: 'tube' | 'plate' | 'flat-lattice' | 'lattice';
  start?: number;
  bays?: number;
  steel?: Surface;
  /** Height and width of the housing above the second mirror. */
  cabin?: { width: number; height: number; surface?: Surface; isOpen?: boolean; sides?: number };
  sides?: number;
}

/** The second mirror, or the receivers, on their legs. Returns the height of the top. */
export function addFocus(kit: Kit, bowl: Bowl, shape: FocusShape): number {
  const { legs, foot, mirror, mirrorHeight, leg, kind, start = legs === 4 ? Math.PI / 4 : -Math.PI / 2, bays = 12, steel = WHITE, cabin, sides = 40 } = shape;
  const base = bowl.vertex + mirrorHeight;
  const reach = Math.max(mirror * 0.42, (cabin?.width ?? 0) / 2);
  const holdAt = base + (cabin?.height ?? mirror * 0.3) * 0.55;
  for (let k = 0; k < legs; k++) {
    const angle = start + (k / legs) * 2 * Math.PI;
    const [low, high] = [around(angle, foot, surfaceAt(bowl, foot)), around(angle, reach, holdAt)];
    if (kind === 'tube') kit.pipe(steel, low, high, leg / 2, { sides: 10 });
    // The narrow edge of a leg points at the dish, so that it hides little of it
    else if (kind === 'plate') kit.bar(steel, low, high, leg * 0.35, leg, { up: around(angle, 1, 0) });
    else kit.truss(steel, low, high, { width: leg * 0.38, depth: kind === 'lattice' ? leg : 0, bays, chord: leg * (kind === 'lattice' ? 0.13 : 0.16), up: kind === 'lattice' ? around(angle, 1, 0) : around(angle + Math.PI / 2, 1, 0) });
    kit.at(low, -angle, () => kit.box(steel, [0, 0.02 * leg, 0], [leg * 1.5, leg * 0.3, leg * 0.8]));
  }
  // A hyperboloid that bulges towards the dish
  const r = mirror / 2;
  const curve = Array.from({ length: 8 }, (_, k) => [(r * k) / 7, base + ((k / 7) ** 2) * mirror * 0.13] as const);
  kit.shell(WHITE, curve, { sides });
  const edge = curve[curve.length - 1][1];
  kit.shell(WHITE, [[r, edge], [r, edge + mirror * 0.05], [r * 0.5, edge + mirror * 0.14], [0, edge + mirror * 0.14]], { sides });
  let top = edge + mirror * 0.14;
  if (cabin) {
    const { width, height, surface = WHITE, isOpen = false, sides: walls = 4 } = cabin;
    const floor = edge + mirror * 0.05;
    top = floor + height;
    if (isOpen) {
      kit.truss(steel, [0, floor, 0], [0, top, 0], { width, bays: Math.max(1, Math.round(height / width)), chord: leg * 0.14, isCrossed: true });
      kit.box(LIGHT_GREY, [0, floor + height * 0.45, 0], [width * 0.6, height * 0.5, width * 0.6]);
    } else if (walls === 4) kit.box(surface, [0, floor + height / 2, 0], [width, height, width], Math.PI / 4 - start);
    else kit.pipe(surface, [0, floor, 0], [0, top, 0], width / 2, { sides: 28, isCapped: true });
    kit.railing(steel, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
      const spin = Math.PI / 4 - start;
      const [px, pz] = [(x * width) / 2, (z * width) / 2];
      return [px * Math.cos(spin) + pz * Math.sin(spin), top, pz * Math.cos(spin) - px * Math.sin(spin)] as Point;
    }), { isClosed: true, spacing: 1.2 });
  }
  return top;
}

/** A round housing for the receivers in the middle of the dish. */
export function addReceiverCone(kit: Kit, bowl: Bowl, { width, height, top = width * 0.7, isDark = true, surface = WHITE }: { width: number; height: number; top?: number; isDark?: boolean; surface?: Surface }): void {
  const floor = bowl.vertex - 0.2;
  kit.pipe(surface, [0, floor, 0], [0, bowl.vertex + height, 0], width / 2, { endRadius: top / 2, sides: 32 });
  kit.disc(isDark ? DARK_GREY : surface, [0, bowl.vertex + height, 0], [0, 1, 0], top / 2, 32);
  kit.shell(LIGHT_GREY, [[top / 2, bowl.vertex + height - 0.12], [top / 2 + 0.08, bowl.vertex + height - 0.12], [top / 2 + 0.08, bowl.vertex + height + 0.04], [top / 2 - 0.1, bowl.vertex + height + 0.04]], { sides: 32 });
}

export interface GearShape {
  radius: number;
  /** Distance of each wheel from the middle, along the axle. */
  offsets: readonly number[];
  width: number;
  /** Radians of the arc, centred straight below. */
  sweep?: number;
  spokes?: number;
  steel?: Surface;
  hub?: number;
  counterweight?: { width: number; height: number; depth: number; drop: number };
}

/** The wheel behind the dish that motors on the mount push round, and the weight that balances the dish. */
export function addGear(kit: Kit, { radius, offsets, width, sweep = Math.PI, spokes = 7, steel = WHITE, hub = width, counterweight }: GearShape): void {
  const steps = Math.max(20, Math.round(sweep * 11));
  const at = (share: number, r: number, x: number): Point => {
    const angle = -Math.PI / 2 + (share - 0.5) * sweep;
    return [x, Math.sin(angle) * r, Math.cos(angle) * r];
  };
  for (const x of offsets) {
    for (let k = 0; k < steps; k++) {
      const [a, b] = [k / steps, (k + 1) / steps];
      const out = at((a + b) / 2, 1, 0);
      kit.bar(steel, at(a, radius, x), at(b, radius, x), width, width * 0.35, { up: out, isOpen: true });
      kit.bar(steel, at(a, radius - width * 0.7, x), at(b, radius - width * 0.7, x), width * 0.35, width * 1.1, { up: out, isOpen: true });
      kit.bar(steel, at(a, radius - width * 1.4, x), at(b, radius - width * 1.4, x), width * 0.8, width * 0.25, { up: out, isOpen: true });
      // The toothed rack
      kit.bar(DARK_GREY, at(a, radius + width * 0.24, x), at(b, radius + width * 0.24, x), width * 0.45, width * 0.16, { up: out, isOpen: true });
    }
    for (let k = 0; k <= spokes; k++) kit.girder(steel, at(k / spokes, hub, x), at(k / spokes, radius - width, x), width * 0.6, width * 0.8, [1, 0, 0]);
  }
  if (counterweight) {
    const { width: across, height, depth, drop } = counterweight;
    kit.box(LIGHT_GREY, [0, -drop, 0], [across, height, depth]);
    for (const z of [-0.33, 0, 0.33]) kit.box(steel, [0, -drop, z * depth], [across * 1.02, height * 1.04, depth * 0.06]);
  }
}

/** The stiff middle of the framework and the box that sits on the axle. */
export function addHub(kit: Kit, bowl: Bowl, { width, bearing, girder, steel = WHITE, depth, clad = true }: { width: number; bearing: number; girder: number; steel?: Surface; depth: number; clad?: boolean }): void {
  const top = bowl.vertex - depth;
  if (clad) kit.shell(sheeted('#dfe1de', { width: 2, height: 2 }), [[width * 0.36, 0], [width / 2, top], [width / 2, bowl.vertex - 0.4]], { sides: 32 });
  const half = width * 0.36;
  for (const z of [-half, half]) {
    kit.girder(steel, [-width / 2, top, z], [width / 2, top, z], girder, girder * 1.5);
    for (const side of [-1, 1]) kit.girder(steel, [side * bearing, 0, 0], [side * width * 0.42, top, z], girder, girder * 1.2);
  }
  for (const side of [-1, 1]) {
    kit.girder(steel, [side * width * 0.42, top, -half], [side * width * 0.42, top, half], girder, girder * 1.5);
    kit.pipe(GALVANISED, [side * bearing * 0.82, 0, 0], [side * bearing * 1.16, 0, 0], girder * 0.75, { sides: 20, isCapped: true });
    kit.girder(steel, [side * bearing * 0.82, 0, 0], [0, top, 0], girder * 0.8, girder);
  }
  kit.pipe(steel, [-bearing * 0.9, 0, 0], [bearing * 0.9, 0, 0], girder * 0.55, { sides: 16 });
}

/** Points on a level square, corner by corner. */
export const square = (half: number, y: number): Point[] => [[-half, y, -half], [half, y, -half], [half, y, half], [-half, y, half]];
export const between = mix;
