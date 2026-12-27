/** Parts that many rockets share: joints, cable ducts, fairings, fins, legs, struts. */

import * as THREE from 'three';
import type { RocketPaint } from '@/lib/sites/rocket-shapes';
import { around, type Kit, type Point, type Profile } from './kit';
import type { SurfaceName } from './surfaces';

/** A surface and the colour it is painted. */
export type Finish = readonly [surface: SurfaceName, hex: string];

/** What each paint is made of, and its colour. */
export const FINISHES: Record<RocketPaint, Finish> = {
  white: ['paint', '#eceeed'], black: ['paint', '#1a1b1d'], grey: ['paint', '#8a9196'], pale: ['paint', '#cfd2d1'],
  carbon: ['carbon', '#1d1e20'], steel: ['steel', '#c3c5c6'], silver: ['paint', '#b3b8bb'], bronze: ['metal', '#b07a4c'],
  foam: ['foam', '#b8622a'], ochre: ['foam', '#d3923f'], cork: ['foam', '#8a6a4a'],
  orange: ['paint', '#c05c28'], red: ['paint', '#b9211f'], brick: ['paint', '#98352a'], blue: ['paint', '#1f5fae'], navy: ['paint', '#1a2a5e'],
  green: ['paint', '#5c7a56'], yellow: ['paint', '#d9a91f'], sky: ['paint', '#5ba3d6'],
};

/** Metal seen through a coat of paint does not shine: riveted skirts are painted metal. */
export const riveted = (finish: Finish): Finish => (finish[0] === 'paint' ? ['riveted', finish[1]] : finish);

const GROOVE = { depth: 0.014, height: 0.022 };

/** The gap between two stages, with a flange on either side. */
export function addJoint(kit: Kit, radius: number, height: number, hex: string, segments = 72): void {
  const { depth, height: gap } = GROOVE;
  kit.revolve('riveted', hex, [[radius, height - 0.075], [radius + 0.012, height - 0.07], [radius + 0.012, height - gap / 2], [radius - depth, height - gap / 2]], { segments });
  kit.revolve('paint', '#141517', [[radius - depth, height - gap / 2 - 0.001], [radius - depth, height + gap / 2 + 0.001]], { segments });
  kit.revolve('riveted', hex, [[radius - depth, height + gap / 2], [radius + 0.012, height + gap / 2], [radius + 0.012, height + 0.07], [radius, height + 0.075]], { segments });
}

export function addBand(kit: Kit, radius: number, height: number, width: number, paint: RocketPaint, topRadius = radius, segments = 72): void {
  const [name, hex] = FINISHES[paint];
  kit.revolve(name, hex, [[radius + 0.004, height], [topRadius + 0.004, height + width]], { segments });
}

export interface PanelRow {
  height: number;
  /** Radius of the body underneath. */
  body: number;
  halfWidth: number;
  depth: number;
}

/**
 * A cover that sits on the side of the body: a cable duct, a leg, a blister.
 * `chamfer` is the share of its half width that slopes down to the skin.
 */
export function addCover(kit: Kit, finish: Finish, heading: number, rows: readonly PanelRow[], chamfer = 0.15): void {
  const position: number[] = [];
  const section = ({ height, body, halfWidth, depth }: PanelRow): Point[] => {
    const inner = halfWidth * (1 - chamfer);
    const skin = (x: number) => Math.sqrt(Math.max(0, body ** 2 - x ** 2));
    // Its face is flat if it is narrow, and follows the body if it is wide
    const lift = (x: number) => Math.max(skin(x) + depth, body + depth - (body - skin(halfWidth)) * 0.65);
    return [[-halfWidth, height, skin(halfWidth) - 0.01], [-inner, height, lift(inner)], [0, height, body + depth], [inner, height, lift(inner)], [halfWidth, height, skin(halfWidth) - 0.01]];
  };
  const quad = (a: Point, b: Point, c: Point, d: Point) => position.push(...a, ...b, ...c, ...a, ...c, ...d);
  const sections = rows.map(section);
  sections.slice(1).forEach((upper, k) => {
    const lower = sections[k];
    for (let i = 0; i + 1 < lower.length; i++) quad(lower[i], lower[i + 1], upper[i + 1], upper[i]);
  });
  for (const [end, isTop] of [[sections[0], false], [sections[sections.length - 1], true]] as const) {
    for (let i = 1; i + 1 < end.length; i++) position.push(...end[0], ...(isTop ? end[i] : end[i + 1]), ...(isTop ? end[i + 1] : end[i]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  kit.at([0, 0, 0], heading, () => kit.add(finish[0], finish[1], geometry));
}

/** A cable duct along the body: a long cover with bevelled ends and a strap every few metres. */
export function addDuct(kit: Kit, finish: Finish, heading: number, radius: number, from: number, to: number, width: number, depth: number): void {
  const row = (height: number, share: number): PanelRow => ({ height, body: radius, halfWidth: width / 2, depth: depth * share });
  const bevel = Math.min(width, (to - from) * 0.1);
  addCover(kit, finish, heading, [row(from, 0.05), row(from + bevel, 1), row(to - bevel, 1), row(to, 0.05)]);
  const straps = Math.floor((to - from - bevel * 2) / 2.4);
  for (let k = 1; k <= straps; k++) {
    const y = from + bevel + ((to - from - bevel * 2) * k) / (straps + 1);
    kit.box('metal', '#b9bcbd', around(radius + depth / 2 + 0.004, heading, y), [width * 1.12, 0.05, depth + 0.012], heading);
  }
}

/** A round pipe held off the body by brackets, such as an outside feed line. */
export function addFeedLine(kit: Kit, finish: Finish, heading: number, radius: number, from: number, to: number, pipe: number): void {
  const out = radius + pipe + 0.08;
  kit.pipe(finish[0], finish[1], [around(radius - pipe, heading, from), around(out, heading, from + pipe * 3), around(out, heading, (from + to) / 2), around(out, heading, to - pipe * 3), around(radius - pipe, heading, to)], pipe, 14);
  const brackets = Math.max(1, Math.floor((to - from) / 3));
  for (let k = 0; k < brackets; k++) {
    const y = from + ((to - from) * (k + 0.75)) / (brackets + 0.5);
    kit.box('metal', '#a7aaab', around(radius + 0.04, heading, y), [pipe * 1.5, 0.1, 0.16], heading);
  }
}

/** Long flat strip on a leaning wall, such as the split between two halves of a fairing. */
export function addSplitLine(kit: Kit, profile: Profile, heading: number, hex: string): void {
  kit.at([0, 0, 0], heading, () => {
    for (let k = 0; k + 1 < profile.length; k++) {
      const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]];
      if (Math.hypot(r1 - r0, y1 - y0) < 0.01) continue;
      const lean = Math.atan2(r1 - r0, y1 - y0);
      const matrix = new THREE.Matrix4().makeRotationX(lean).setPosition(0, (y0 + y1) / 2, (r0 + r1) / 2);
      const length = Math.hypot(r1 - r0, y1 - y0) + 0.004;
      kit.add('paint', hex, new THREE.BoxGeometry(0.09, length, 0.012), matrix);
      kit.add('paint', '#1c1d1f', new THREE.BoxGeometry(0.014, length, 0.018), matrix);
    }
  });
}

/** Round ports that let the air out of a fairing on the way up. */
export function addVents(kit: Kit, radius: number, height: number, count: number, size: number, hex: string): void {
  for (const heading of Array.from({ length: count }, (_, k) => (360 * (k + 0.5)) / count)) {
    const turn = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(...around(radius - 0.004, heading, height));
    kit.add('paint', hex, new THREE.CylinderGeometry(size, size, 0.02, 20), turn);
    kit.add('paint', '#26282a', new THREE.CylinderGeometry(size * 0.72, size * 0.72, 0.024, 20), turn);
  }
}

export interface FinShape {
  /** Length at the body, at the tip, and how far it stands out. */
  root: number;
  tip: number;
  span: number;
  /** How much lower the front of the tip is than the front of the root. */
  sweep: number;
  thickness: number;
}

/** A fin with sharpened edges; its root runs up from the origin, along the body. */
export function finGeometry({ root, tip, span, sweep, thickness }: FinShape): THREE.BufferGeometry {
  const section = (x: number, low: number, high: number, half: number): Point[] => {
    const chord = high - low;
    return [[x, low, 0], [x, low + chord * 0.12, half], [x, high - chord * 0.22, half], [x, high, 0], [x, high - chord * 0.22, -half], [x, low + chord * 0.12, -half]];
  };
  const [inner, outer] = [section(0, 0, root, thickness / 2), section(span, root - sweep - tip, root - sweep, thickness / 3)];
  const position: number[] = [];
  inner.forEach((a, k) => {
    const next = (k + 1) % inner.length;
    position.push(...a, ...inner[next], ...outer[next], ...a, ...outer[next], ...outer[k]);
  });
  for (let k = 1; k + 1 < outer.length; k++) position.push(...outer[0], ...outer[k], ...outer[k + 1]);
  // Faces have to look outwards whichever way round the section was listed
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const p = geometry.attributes.position;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const centre = new THREE.Vector3(span / 2, root / 2, 0);
  for (let k = 0; k < p.count; k += 3) {
    a.fromBufferAttribute(p, k); b.fromBufferAttribute(p, k + 1); c.fromBufferAttribute(p, k + 2);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    if (face.dot(a.clone().add(b).add(c).divideScalar(3).sub(centre)) < 0) { p.setXYZ(k + 1, c.x, c.y, c.z); p.setXYZ(k + 2, b.x, b.y, b.z); }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Places a fin whose root stands on the body at a heading. */
export function addFin(kit: Kit, finish: Finish, heading: number, radius: number, base: number, shape: FinShape): void {
  const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading - 90)).setPosition(...around(radius - 0.03, heading, base));
  kit.add(finish[0], finish[1], finGeometry(shape), matrix);
}

export interface GridFinShape {
  width: number;
  height: number;
  /** Depth of the lattice, front to back. */
  depth: number;
  cells: number;
  hex: string;
  /** Narrows to its hinge at the top, as SpaceX's titanium fins do. */
  isPeaked?: boolean;
}

/** A lattice fin folded flat against the body, hinge at the top; its lower edge is at `base`. */
export function addGridFin(kit: Kit, heading: number, radius: number, base: number, { width, height, depth, cells, hex, isPeaked }: GridFinShape): void {
  const half = width / 2;
  const shoulder = isPeaked ? height * 0.74 : height;
  const peak = isPeaked ? half * 0.3 : half;
  const widthAt = (y: number) => (y <= shoulder ? half : half - ((half - peak) * (y - shoulder)) / (height - shoulder));
  const wall = Math.max(0.012, width * 0.012);
  const out = radius + 0.1 + depth / 2;
  const bar = (a: readonly [number, number], b: readonly [number, number], thick: number, deep = depth) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const matrix = new THREE.Matrix4().makeRotationZ(-Math.atan2(dx, dy)).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    kit.add('metal', hex, new THREE.BoxGeometry(thick, Math.hypot(dx, dy), deep), matrix);
  };
  kit.at(around(out, heading, base), heading, () => {
    const outline: [number, number][] = [[-half, 0], [-half, shoulder], [-peak, height], [peak, height], [half, shoulder], [half, 0]];
    outline.forEach((a, k) => { if (isPeaked || k !== 1 && k !== 3) bar(a, outline[(k + 1) % outline.length], wall * 2.6); });
    // Two sets of slanted walls, cut off at the outline
    const step = width / cells;
    for (const lean of [-1, 1]) {
      for (let k = -Math.ceil(height / step) - cells; k <= Math.ceil(height / step) + cells; k++) {
        const inside: [number, number][] = [];
        for (let i = 0; i <= 160; i++) {
          const y = (height * i) / 160;
          const x = k * step + lean * y - lean * half;
          if (Math.abs(x) <= widthAt(y)) inside.push([x, y]);
        }
        if (inside.length > 6) bar(inside[0], inside[inside.length - 1], wall);
      }
    }
    // Hinge and the arm that turns it
    kit.box('metal', '#4a4c4e', [0, height + 0.1, -depth * 0.2], [peak * 1.7, 0.24, depth * 1.3]);
    kit.add('metal', '#77797b', new THREE.CylinderGeometry(0.075, 0.075, peak * 2.3, 14).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, height + 0.12, 0));
  });
}

/** A strut with a fitting at either end. */
export function addStrut(kit: Kit, hex: string, a: Point, b: Point, radius: number): void {
  kit.tube('metal', hex, a, b, radius, radius, 12);
  for (const end of [a, b]) kit.add('metal', '#8b8e90', new THREE.SphereGeometry(radius * 1.7, 12, 8), new THREE.Matrix4().makeTranslation(...end));
}

/** Open truss between two stages, `count` pairs of slanted tubes. */
export function addTruss(kit: Kit, hex: string, [bottom, top]: readonly [number, number], base: number, height: number, count: number, thickness: number): void {
  for (let k = 0; k < count; k++) {
    const step = 360 / count;
    const foot = around(bottom, k * step, base);
    for (const side of [-0.5, 0.5]) kit.tube('metal', hex, foot, around(top, (k + side) * step, base + height), thickness, thickness, 8);
  }
  for (const [r, y] of [[bottom, base], [top, base + height]] as const) {
    kit.revolve('metal', hex, [[r - thickness * 1.2, y - thickness * 1.4], [r + thickness * 1.2, y - thickness * 1.4], [r + thickness * 1.2, y + thickness * 1.4], [r - thickness * 1.2, y + thickness * 1.4], [r - thickness * 1.2, y - thickness * 1.4]], { segments: 64 });
  }
}

/** Closes the bottom of a stage: a heat shield set back a little, with a cuff around each engine. */
export function addHeatShield(kit: Kit, radius: number, height: number, cuffs: readonly { place: Point; radius: number }[], hex = '#3a3835'): void {
  const [lip, recess] = [Math.min(0.05, radius * 0.03), Math.min(0.16, radius * 0.08)];
  kit.revolve('riveted', '#55565a', [[radius - lip, height + recess], [radius - lip, height], [radius, height]].reverse() as unknown as Profile, { segments: 72 });
  kit.revolve('blanket', hex, [[0, height + recess], [radius - lip, height + recess]], { segments: 72 });
  for (const { place: [x, , z], radius: cuff } of cuffs) {
    kit.at([x, 0, z], 0, () => kit.revolve('blanket', '#57534d', [[cuff * 0.8, height - cuff * 0.32], [cuff * 1.12, height + recess * 0.2], [cuff * 1.22, height + recess]], { segments: 28 }));
  }
}
