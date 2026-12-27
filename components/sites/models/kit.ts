/**
 * kit.ts
 *
 * A box of parts for antennas and observatories: beams, trusses, shells, decks
 * with railings, stairs, windows. Everything of one material becomes one mesh.
 * `build` also bakes how much of the sky each point sees, so that frameworks
 * have depth. Units are metres; y is up, x is east and z is south.
 */

import * as THREE from 'three';
import type { Point } from './assembly';
import { GLASS, type Surface } from './surfaces';

export type Outline = readonly (readonly [x: number, z: number])[];

interface Buffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

const add = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: Point, k: number): Point => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lengthOf = (a: Point) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Point): Point => times(a, 1 / (lengthOf(a) || 1));
export const mix = (a: Point, b: Point, k: number): Point => add(times(a, 1 - k), b, k);
export const distance = (a: Point, b: Point) => lengthOf(minus(a, b));

const UP: Point = [0, 1, 0];

/** Directions across a beam: `side` is level, `top` is as upright as the beam allows. */
function frameOf(from: Point, to: Point, up: Point = UP): { along: Point; side: Point; top: Point; length: number } {
  const span = minus(to, from);
  const length = lengthOf(span);
  const along = unit(span);
  const reference: Point = Math.abs(dot(along, unit(up))) > 0.985 ? (Math.abs(along[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]) : up;
  const side = unit(cross(along, reference));
  return { along, side, top: cross(side, along), length };
}

export interface TrussShape {
  width: number;
  /** Across the other way; square when absent, flat when 0. */
  depth?: number;
  endWidth?: number;
  endDepth?: number;
  bays: number;
  chord: number;
  web?: number;
  up?: Point;
  /** Both diagonals in every bay. */
  isCrossed?: boolean;
  /** No bars straight across. */
  isBare?: boolean;
}

export interface ShellShape {
  sides?: number;
  /** Start and sweep about the vertical, radians; 0 is east, growing towards the south. */
  start?: number;
  sweep?: number;
  /** Texture coordinates as [radius, turn] for reflector panels instead of metres. */
  isPolar?: boolean;
  /** Seen from below or from inside. */
  isInside?: boolean;
  centre?: Point;
}

const SMOOTH = Math.cos(THREE.MathUtils.degToRad(38));

export class Kit {
  private readonly parts = new Map<THREE.Material, Buffers>();
  private readonly open = new Set<THREE.Material>();
  private place: THREE.Matrix4 | null = null;
  private readonly moved = new THREE.Vector3();

  private buffers({ material }: Surface): Buffers {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, part = { positions: [], normals: [], uvs: [], colors: [], indices: [] });
    return part;
  }

  private vertex(part: Buffers, color: THREE.Color, p: Point, n: Point, u: number, v: number): void {
    const { moved, place } = this;
    if (place) {
      moved.set(...p).applyMatrix4(place);
      part.positions.push(moved.x, moved.y, moved.z);
      moved.set(...n).transformDirection(place);
      part.normals.push(moved.x, moved.y, moved.z);
    } else {
      part.positions.push(p[0], p[1], p[2]);
      part.normals.push(n[0], n[1], n[2]);
    }
    part.uvs.push(u, v);
    part.colors.push(color.r, color.g, color.b);
  }

  /** Large smooth surfaces under the open sky: the coarse grid of the baked shade would leave blotches on them. */
  inTheOpen({ material }: Surface): this {
    this.open.add(material);
    return this;
  }

  // ─── Placing groups of parts ───────────────────────────────

  /** Everything that `build` adds is moved by `place` as well. */
  within(place: THREE.Matrix4, build: (kit: Kit) => void): this {
    const outer = this.place;
    this.place = outer ? outer.clone().multiply(place) : place;
    build(this);
    this.place = outer;
    return this;
  }
  /** Turned about the vertical (counter-clockwise from above), then moved. */
  at([x, y, z]: Point, turn: number, build: (kit: Kit) => void): this {
    return this.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), build);
  }
  /** `count` copies, evenly turned about the vertical. */
  around(count: number, build: (kit: Kit, k: number) => void, start = 0): this {
    for (let k = 0; k < count; k++) this.at([0, 0, 0], start + (k / count) * 2 * Math.PI, kit => build(kit, k));
    return this;
  }

  // ─── Flat things ───────────────────────────────────────────

  /** Corners counter-clockwise as seen from the front; texture coordinates in metres along the first edge. */
  quad(surface: Surface, a: Point, b: Point, c: Point, d: Point): this {
    const part = this.buffers(surface);
    const normal = unit(cross(minus(b, a), minus(d, a)));
    const right = unit(minus(b, a));
    const upwards = cross(normal, right);
    const first = part.positions.length / 3;
    for (const p of [a, b, c, d]) {
      const own = minus(p, a);
      this.vertex(part, surface.color, p, normal, dot(own, right), dot(own, upwards));
    }
    part.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    return this;
  }

  /** Corners counter-clockwise as seen from the front; texture coordinates (0, 0), (1, 0) and (0, 1). */
  triangle(surface: Surface, a: Point, b: Point, c: Point): this {
    const part = this.buffers(surface);
    const normal = unit(cross(minus(b, a), minus(c, a)));
    const first = part.positions.length / 3;
    this.vertex(part, surface.color, a, normal, 0, 0);
    this.vertex(part, surface.color, b, normal, 1, 0);
    this.vertex(part, surface.color, c, normal, 0, 1);
    part.indices.push(first, first + 1, first + 2);
    return this;
  }

  /** Like a triangle, but its texture is laid out in metres, upright along the slope. */
  facet(surface: Surface, a: Point, b: Point, c: Point): this {
    const part = this.buffers(surface);
    const normal = unit(cross(minus(b, a), minus(c, a)));
    const right = Math.abs(normal[1]) > 0.999 ? ([1, 0, 0] as const) : unit(cross(UP, normal));
    const upwards = cross(normal, right);
    const first = part.positions.length / 3;
    for (const p of [a, b, c]) this.vertex(part, surface.color, p, normal, dot(p, right), dot(p, upwards));
    part.indices.push(first, first + 1, first + 2);
    return this;
  }

  /** A rectangular bar; `height` is measured along `up`. */
  bar(surface: Surface, from: Point, to: Point, width: number, height = width, { up, isOpen = false }: { up?: Point; isOpen?: boolean } = {}): this {
    const { side, top } = frameOf(from, to, up);
    const [w, h] = [width / 2, height / 2];
    const corners = ([[-w, -h], [w, -h], [w, h], [-w, h]] as const).map(([s, t]) => add(times(side, s), top, t));
    for (let k = 0; k < 4; k++) {
      const [p, q] = [corners[k], corners[(k + 1) % 4]];
      this.quad(surface, add(from, q), add(from, p), add(to, p), add(to, q));
    }
    if (isOpen) return this;
    this.quad(surface, add(from, corners[0]), add(from, corners[1]), add(from, corners[2]), add(from, corners[3]));
    return this.quad(surface, add(to, corners[1]), add(to, corners[0]), add(to, corners[3]), add(to, corners[2]));
  }

  /** An I-beam. */
  girder(surface: Surface, from: Point, to: Point, width: number, height: number, up: Point = UP): this {
    const { top } = frameOf(from, to, up);
    const flange = Math.max(0.03, height * 0.07);
    for (const sign of [-1, 1]) {
      const lift = times(top, sign * (height / 2 - flange / 2));
      this.bar(surface, add(from, lift), add(to, lift), width, flange, { up });
    }
    return this.bar(surface, from, to, Math.max(0.03, width * 0.1), height - flange * 2, { up, isOpen: true });
  }

  /** Counter-clockwise from above when `turn` is positive. */
  box(surface: Surface, [x, y, z]: Point, [width, height, depth]: Point, turn = 0): this {
    const [w, h, d] = [width / 2, height / 2, depth / 2];
    return this.at([x, y, z], turn, () => {
      this.quad(surface, [-w, -h, d], [w, -h, d], [w, h, d], [-w, h, d]);
      this.quad(surface, [w, -h, d], [w, -h, -d], [w, h, -d], [w, h, d]);
      this.quad(surface, [w, -h, -d], [-w, -h, -d], [-w, h, -d], [w, h, -d]);
      this.quad(surface, [-w, -h, -d], [-w, -h, d], [-w, h, d], [-w, h, -d]);
      this.quad(surface, [-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]);
      this.quad(surface, [-w, -h, -d], [w, -h, -d], [w, -h, d], [-w, -h, d]);
    });
  }

  /** Walls on an outline and a roof; the outline runs counter-clockwise as seen on a map (x east, z south). */
  prism(surface: Surface, outline: Outline, low: number, high: number, roof: Surface | null = surface): this {
    const count = outline.length;
    let along = 0;
    const part = this.buffers(surface);
    for (let k = 0; k < count; k++) {
      const [[x0, z0], [x1, z1]] = [outline[k], outline[(k + 1) % count]];
      const length = Math.hypot(x1 - x0, z1 - z0);
      const normal: Point = [-(z1 - z0) / length, 0, (x1 - x0) / length];
      const first = part.positions.length / 3;
      ([[x0, low, z0, along], [x1, low, z1, along + length], [x1, high, z1, along + length], [x0, high, z0, along]] as const)
        .forEach(([x, y, z, u]) => this.vertex(part, surface.color, [x, y, z], normal, u, y - low));
      part.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      along += length;
    }
    return roof ? this.plate(roof, outline, high) : this;
  }

  /** A flat, level surface seen from above. */
  plate(surface: Surface, outline: Outline, y: number): this {
    const part = this.buffers(surface);
    const first = part.positions.length / 3;
    outline.forEach(([x, z]) => this.vertex(part, surface.color, [x, y, z], UP, x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, -z)), [])) part.indices.push(first + a, first + b, first + c);
    return this;
  }

  // ─── Round things ──────────────────────────────────────────

  pipe(surface: Surface, from: Point, to: Point, radius: number, { endRadius = radius, sides = 8, isCapped = false }: { endRadius?: number; sides?: number; isCapped?: boolean } = {}): this {
    const { along, side, top, length } = frameOf(from, to);
    const part = this.buffers(surface);
    const first = part.positions.length / 3;
    const lean = (radius - endRadius) / (length || 1);
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * 2 * Math.PI;
      const out = add(times(side, Math.cos(angle)), top, Math.sin(angle));
      const normal = unit(add(out, along, lean));
      const u = angle * Math.max(radius, endRadius);
      this.vertex(part, surface.color, add(from, out, radius), normal, u, 0);
      this.vertex(part, surface.color, add(to, out, endRadius), normal, u, length);
      if (k < sides) {
        const i = first + k * 2;
        part.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
    if (isCapped) {
      this.disc(surface, from, times(along, -1), radius, sides);
      this.disc(surface, to, along, endRadius, sides);
    }
    return this;
  }

  disc(surface: Surface, centre: Point, facing: Point, radius: number, sides = 16): this {
    const part = this.buffers(surface);
    const { side, top } = frameOf([0, 0, 0], facing);
    const first = part.positions.length / 3;
    this.vertex(part, surface.color, centre, facing, 0, 0);
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * 2 * Math.PI;
      const [u, v] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      this.vertex(part, surface.color, add(add(centre, side, u), top, v), facing, u, v);
      if (k < sides) part.indices.push(first, first + k + 1, first + k + 2);
    }
    // `side`, `top` and the direction form a left-handed set when seen from the front
    const flipped = dot(cross(side, top), facing) < 0;
    if (flipped) for (let i = part.indices.length - sides * 3; i < part.indices.length; i += 3) [part.indices[i + 1], part.indices[i + 2]] = [part.indices[i + 2], part.indices[i + 1]];
    return this;
  }

  /** A surface of revolution about the vertical through `centre`, from [radius, height] pairs; seen from the right of their direction. */
  shell(surface: Surface, profile: readonly (readonly [radius: number, y: number])[], { sides = 48, start = 0, sweep = 2 * Math.PI, isPolar = false, isInside = false, centre = [0, 0, 0] }: ShellShape = {}): this {
    const part = this.buffers(surface);
    const sign = isInside ? -1 : 1;
    const slopes = profile.slice(1).map(([r, y], k) => unit([y - profile[k][1], -(r - profile[k][0]), 0]));
    const widest = Math.max(...profile.map(([r]) => r));
    let along = 0;
    slopes.forEach((slope, k) => {
      const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]];
      const joined = (other: Point | undefined) => (other && dot(other, slope) > SMOOTH ? unit(add(other, slope)) : slope);
      const [low, high] = [joined(slopes[k - 1]), joined(slopes[k + 1])];
      const end = along + Math.hypot(r1 - r0, y1 - y0);
      const first = part.positions.length / 3;
      for (let i = 0; i <= sides; i++) {
        const angle = start + (i / sides) * sweep;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const put = (r: number, y: number, n: Point, v: number) => this.vertex(part, surface.color,
          [centre[0] + c * r, centre[1] + y, centre[2] + s * r], [c * n[0] * sign, n[1] * sign, s * n[0] * sign],
          isPolar ? r : (angle - start) * widest, isPolar ? angle / (2 * Math.PI) : v);
        put(r0, y0, low, along);
        put(r1, y1, high, end);
        if (i < sides) {
          const a = first + i * 2;
          if (isInside) part.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          else part.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      along = end;
    });
    return this;
  }

  /** Any smooth surface: `point(u, v)` for u and v from 0 to 1, seen from the side where u runs right and v runs up. */
  sheet(surface: Surface, point: (u: number, v: number) => Point, across: number, up: number, texture: (u: number, v: number, p: Point) => readonly [number, number] = (_, __, p) => [p[0], p[2]]): this {
    const part = this.buffers(surface);
    const first = part.positions.length / 3;
    const step = 1e-3;
    for (let j = 0; j <= up; j++) {
      for (let i = 0; i <= across; i++) {
        const [u, v] = [i / across, j / up];
        const p = point(u, v);
        const [u0, u1, v0, v1] = [Math.max(0, u - step), Math.min(1, u + step), Math.max(0, v - step), Math.min(1, v + step)];
        // Where the surface closes to a point, its direction is the one just beside it
        const beside = Math.min(1 - step * 4, Math.max(step * 4, v));
        const normal = unit(cross(minus(point(u1, beside), point(u0, beside)), minus(point(u, v1), point(u, v0))));
        const [s, t] = texture(u, v, p);
        this.vertex(part, surface.color, p, normal, s, t);
        if (i < across && j < up) {
          const a = first + j * (across + 1) + i;
          part.indices.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1);
        }
      }
    }
    return this;
  }

  // ─── Steelwork ─────────────────────────────────────────────

  /** Bars through all points, one after the other. */
  chain(surface: Surface, points: readonly Point[], width: number, isClosed = false): this {
    points.forEach((p, k) => {
      if (k + 1 < points.length || isClosed) this.bar(surface, p, points[(k + 1) % points.length], width, width, { isOpen: true });
    });
    return this;
  }

  /** A lattice girder: four chords, or two when `depth` is 0, joined by posts and diagonals. */
  truss(surface: Surface, from: Point, to: Point, shape: TrussShape): this {
    const { width, depth = width, endWidth = width, endDepth = depth === width ? endWidth : depth, bays, chord, web = chord * 0.6, up, isCrossed, isBare } = shape;
    const { side, top } = frameOf(from, to, up);
    const isFlat = depth === 0;
    const corners = (k: number): Point[] => {
      const share = k / bays;
      const middle = mix(from, to, share);
      const [w, d] = [(width + (endWidth - width) * share) / 2, (depth + (endDepth - depth) * share) / 2];
      const signs = isFlat ? [[-1, 0], [1, 0]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      return signs.map(([s, t]) => add(add(middle, side, s * w), top, t * d));
    };
    const [first, last] = [corners(0), corners(bays)];
    first.forEach((p, k) => this.bar(surface, p, last[k], chord));
    const faces = isFlat ? [[0, 1]] : [[0, 1], [1, 2], [2, 3], [3, 0]];
    for (let k = 0; k <= bays; k++) {
      const here = corners(k);
      for (const [i, j] of faces) {
        if (!isBare || k === 0 || k === bays) this.bar(surface, here[i], here[j], web, web, { isOpen: true });
        if (k === bays) continue;
        const next = corners(k + 1);
        if (isCrossed || k % 2 === 0) this.bar(surface, here[i], next[j], web, web, { isOpen: true });
        if (isCrossed || k % 2 === 1) this.bar(surface, here[j], next[i], web, web, { isOpen: true });
      }
    }
    return this;
  }

  /** Posts with a hand rail and a knee rail along a path. */
  railing(surface: Surface, path: readonly Point[], { isClosed = false, spacing = 1.6, height = 1.1, gauge = 0.05 }: { isClosed?: boolean; spacing?: number; height?: number; gauge?: number } = {}): this {
    const legs = isClosed ? [...path, path[0]] : path;
    for (let k = 0; k + 1 < legs.length; k++) {
      const [a, b] = [legs[k], legs[k + 1]];
      const length = distance(a, b);
      if (length < 0.05) continue;
      const count = Math.max(1, Math.round(length / spacing));
      const isLast = k + 2 === legs.length && !isClosed;
      for (let i = 0; i < count + (isLast ? 1 : 0); i++) {
        const foot = mix(a, b, i / count);
        this.bar(surface, foot, add(foot, UP, height), gauge, gauge, { isOpen: true });
      }
      for (const share of [1, 0.55]) this.bar(surface, add(a, UP, height * share), add(b, UP, height * share), gauge, gauge, { isOpen: true });
    }
    return this;
  }

  /** Two stringers, treads and hand rails, from the foot to the head. */
  stair(surface: Surface, rail: Surface, foot: Point, head: Point, width = 0.9): this {
    const flat = unit([head[0] - foot[0], 0, head[2] - foot[2]]);
    const side: Point = [-flat[2], 0, flat[0]];
    const rise = head[1] - foot[1];
    const steps = Math.max(2, Math.round(rise / 0.24));
    for (const s of [-1, 1]) {
      const shift = times(side, (s * width) / 2);
      const [low, high] = [add(foot, shift), add(head, shift)];
      this.bar(surface, low, high, 0.06, 0.24, { isOpen: true });
      this.railing(rail, [low, high], { spacing: 1.5 });
    }
    for (let k = 1; k < steps; k++) {
      const middle = mix(foot, head, k / steps);
      this.bar(surface, add(middle, side, -width / 2), add(middle, side, width / 2), 0.26, 0.04, { isOpen: true });
    }
    return this;
  }

  /** Rungs between two rails; `out` points away from the wall. */
  ladder(surface: Surface, foot: Point, head: Point, out: Point, hasCage = false): this {
    const side = unit(cross(minus(head, foot), out));
    const length = distance(foot, head);
    for (const s of [-0.22, 0.22]) this.bar(surface, add(foot, side, s), add(head, side, s), 0.05, 0.05, { isOpen: true });
    const rungs = Math.round(length / 0.32);
    for (let k = 1; k < rungs; k++) {
      const p = mix(foot, head, k / rungs);
      this.bar(surface, add(p, side, -0.22), add(p, side, 0.22), 0.03, 0.03, { isOpen: true });
    }
    if (!hasCage) return this;
    const hoop = (p: Point): Point[] => [0, 0.25, 0.5, 0.75, 1].map(t => {
      const angle = t * Math.PI;
      return add(add(p, side, Math.cos(angle) * 0.36), out, Math.sin(angle) * 0.7);
    });
    const start = Math.min(2.3 / length, 0.5);
    const hoops = Math.max(2, Math.round((length * (1 - start)) / 1));
    const rows = Array.from({ length: hoops + 1 }, (_, k) => hoop(mix(foot, head, start + ((1 - start) * k) / hoops)));
    rows.forEach(row => this.chain(surface, row, 0.035));
    for (const i of [1, 2, 3]) this.bar(surface, rows[0][i], rows[hoops][i], 0.03, 0.03, { isOpen: true });
    return this;
  }

  /** A level platform with an edge beam; railings run along the edges named in `rails`. */
  deck(surface: Surface, rail: Surface, outline: Outline, y: number, { rails = outline.map((_, k) => k), thickness = 0.16 }: { rails?: readonly number[]; thickness?: number } = {}): this {
    this.prism(surface, outline, y - thickness, y);
    this.underside(surface, outline, y - thickness);
    for (const k of rails) {
      const [[x0, z0], [x1, z1]] = [outline[k], outline[(k + 1) % outline.length]];
      this.railing(rail, [[x0, y, z0], [x1, y, z1]]);
    }
    return this;
  }

  underside(surface: Surface, outline: Outline, y: number): this {
    const part = this.buffers(surface);
    const first = part.positions.length / 3;
    outline.forEach(([x, z]) => this.vertex(part, surface.color, [x, y, z], [0, -1, 0], x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, -z)), [])) part.indices.push(first + a, first + c, first + b);
    return this;
  }

  /** A framed window on a wall: `centre` on the wall, `out` its level direction. */
  window(frame: Surface, centre: Point, out: Point, width: number, height: number, { panes = 1, bars = 0, pane = GLASS }: { panes?: number; bars?: number; pane?: Surface } = {}): this {
    return this.at(centre, Math.atan2(out[0], out[2]), () => {
      const [w, h, rim] = [width / 2, height / 2, Math.min(0.09, width * 0.08)];
      this.quad(pane, [-w, -h, 0.03], [w, -h, 0.03], [w, h, 0.03], [-w, h, 0.03]);
      this.bar(frame, [-w, -h, 0.05], [w, -h, 0.05], 0.12, rim).bar(frame, [-w, h, 0.05], [w, h, 0.05], 0.12, rim);
      for (let k = 0; k <= panes; k++) {
        const x = -w + (width * k) / panes;
        this.bar(frame, [x, -h, 0.05], [x, h, 0.05], rim, 0.12, { up: [0, 0, 1], isOpen: true });
      }
      for (let k = 1; k <= bars; k++) this.bar(frame, [-w, -h + (height * k) / (bars + 1), 0.05], [w, -h + (height * k) / (bars + 1), 0.05], 0.1, rim * 0.7, { isOpen: true });
    });
  }

  /** A steel door with its frame, standing at `foot` on a wall. */
  door(leaf: Surface, frame: Surface, foot: Point, out: Point, width = 1, height = 2.1): this {
    return this.at(foot, Math.atan2(out[0], out[2]), () => {
      const w = width / 2;
      this.box(leaf, [0, height / 2, 0.02], [width, height, 0.08]);
      this.bar(frame, [-w - 0.05, 0, 0.04], [-w - 0.05, height + 0.1, 0.04], 0.1, 0.14, { up: [0, 0, 1] });
      this.bar(frame, [w + 0.05, 0, 0.04], [w + 0.05, height + 0.1, 0.04], 0.1, 0.14, { up: [0, 0, 1] });
      this.bar(frame, [-w, height + 0.05, 0.04], [w, height + 0.05, 0.04], 0.14, 0.1);
    });
  }

  /** Slanting slats in a frame. */
  louvres(slat: Surface, inside: Surface, centre: Point, out: Point, width: number, height: number, count = Math.max(3, Math.round(height / 0.35))): this {
    return this.at(centre, Math.atan2(out[0], out[2]), () => {
      const [w, h] = [width / 2, height / 2];
      this.quad(inside, [-w, -h, 0.02], [w, -h, 0.02], [w, h, 0.02], [-w, h, 0.02]);
      const pitch = height / count;
      for (let k = 0; k < count; k++) {
        const y = -h + pitch * k;
        this.quad(slat, [-w, y, 0.2], [w, y, 0.2], [w, y + pitch * 0.8, 0.05], [-w, y + pitch * 0.8, 0.05]);
      }
      for (const x of [-w, w]) this.bar(slat, [x, -h, 0.1], [x, h, 0.1], 0.1, 0.24, { up: [0, 0, 1] });
      for (const y of [-h, h]) this.bar(slat, [-w, y, 0.1], [w, y, 0.1], 0.24, 0.1);
    });
  }

  // ─── The finished model ────────────────────────────────────

  build(): THREE.Group {
    const group = new THREE.Group();
    const meshes = [...this.parts].filter(([, { indices }]) => indices.length > 0);
    const shades = skyShade(meshes.map(([, buffers]) => buffers));
    meshes.forEach(([material, { positions, normals, uvs, colors, indices }], k) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normals, v => Math.round(v * 127)), 3, true));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(colors, v => Math.round(v * 65535)), 3, true));
      geometry.setAttribute('shade', new THREE.BufferAttribute(this.open.has(material) ? shades[k].fill(0) : shades[k], 1, true));
      geometry.setIndex(indices);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    });
    return group;
  }
}

// ─── Baked shade ─────────────────────────────────────────────

const CELLS_ALONG = 48;
const STEPS = [1.1, 1.9, 3, 4.6, 7, 10.5];
/** Share of the light that a cell filled with one sheet its own size holds back. */
const BLOCKS = 0.42;
const DARKEST = 0.88;
const DIRECTIONS: Point[] = [-1, 0, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(z => [x, y, z] as Point)))
  .filter(d => d.some(v => v !== 0)).map(unit);

/**
 * How dark each vertex is, 0 to 255: the parts are poured into a coarse grid,
 * and from every vertex a few rays walk through it towards the sky.
 */
function skyShade(meshes: readonly Buffers[]): Uint8Array<ArrayBuffer>[] {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of meshes) {
    for (let i = 0; i < positions.length; i++) {
      low[i % 3] = Math.min(low[i % 3], positions[i]);
      high[i % 3] = Math.max(high[i % 3], positions[i]);
    }
  }
  const cell = Math.max(0.02, ...high.map((v, k) => v - low[k])) / CELLS_ALONG;
  const [nx, ny, nz] = high.map((v, k) => Math.max(1, Math.ceil((v - low[k]) / cell) + 1));
  const fill = new Float32Array(nx * ny * nz);
  const cellAt = (x: number, y: number, z: number): number => {
    const [i, j, k] = [Math.floor((x - low[0]) / cell), Math.floor((y - low[1]) / cell), Math.floor((z - low[2]) / cell)];
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
  };
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const edge = new THREE.Vector3();
  for (const { positions, indices } of meshes) {
    for (let i = 0; i < indices.length; i += 3) {
      a.fromArray(positions, indices[i] * 3);
      b.fromArray(positions, indices[i + 1] * 3).sub(a);
      c.fromArray(positions, indices[i + 2] * 3).sub(a);
      const area = edge.crossVectors(b, c).length() / 2;
      // A long thin triangle needs points along its length, not by its area
      const points = Math.min(400, Math.max(1, Math.ceil(area / (cell * cell * 0.5)), Math.ceil(Math.max(b.length(), c.length()) / cell)));
      for (let k = 0; k < points; k++) {
        // The golden ratio spreads points evenly
        let [s, t] = [(k + 0.5) / points, (k * 0.618034 + 0.31) % 1];
        if (s + t > 1) [s, t] = [1 - s, 1 - t];
        const at = cellAt(a.x + b.x * s + c.x * t, a.y + b.y * s + c.y * t, a.z + b.z * s + c.z * t);
        if (at >= 0) fill[at] += area / points / (cell * cell);
      }
    }
  }
  return meshes.map(({ positions, normals }) => {
    const shade = new Uint8Array(positions.length / 3);
    for (let v = 0; v < shade.length; v++) {
      const i = v * 3;
      const [ox, oy, oz] = [normals[i], normals[i + 1], normals[i + 2]];
      let [open, total] = [0, 0];
      for (const [dx, dy, dz] of DIRECTIONS) {
        const facing = dx * ox + dy * oy + dz * oz;
        if (facing < 0.12) continue;
        // Light comes from the sky much more than from the ground
        const weight = facing * (dy < -0.1 ? 0.35 : 1);
        let depth = 0;
        for (const step of STEPS) {
          const reach = step * cell;
          const at = cellAt(positions[i] + dx * reach, positions[i + 1] + dy * reach, positions[i + 2] + dz * reach);
          if (at < 0) break;
          depth += fill[at] * BLOCKS;
        }
        open += weight * Math.exp(-depth);
        total += weight;
      }
      shade[v] = Math.round((total ? 1 - open / total : 0) * DARKEST * 255);
    }
    return shade;
  });
}
