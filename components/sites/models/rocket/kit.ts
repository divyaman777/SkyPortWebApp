/**
 * The workbench rockets are built on. Shapes are given in metres and come out
 * with texture coordinates in metres too, so that a weld or a rivet has its
 * real size on every part. Everything of one surface ends up in one mesh.
 *
 * Directions around a rocket are headings in degrees: 0 is south (+z), 90 east (+x).
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface, type SurfaceName } from './surfaces';

export type Point = readonly [x: number, y: number, z: number];
/** Radius and height, from the ground up; the outside is on the right when walking along it. */
export type Profile = readonly (readonly [radius: number, height: number])[];
/** Multiplies a part's colour at a height and heading, for soot and shadowed corners. */
export type Tint = (height: number, heading: number) => number | readonly [number, number, number];

const FULL_TURN = Math.PI * 2;
const radians = THREE.MathUtils.degToRad;
const SMOOTH_WITHIN = Math.cos(radians(32));

export interface RevolveOptions {
  segments?: number;
  /** Heading of its middle and the angle it spans, degrees; all the way round if left out. */
  heading?: number;
  span?: number;
  /** Splits long straight stretches, for colours that change with height. */
  rowHeight?: number;
  tint?: Tint;
}

/** Points along the profile with a normal each: two of them where it has a corner. */
function profileRows(profile: Profile): { radius: number; height: number; along: number; normal: [number, number]; startsPiece: boolean }[] {
  const pieces = profile.slice(1).map(([r, y], k) => {
    const [dr, dy] = [r - profile[k][0], y - profile[k][1]];
    const length = Math.hypot(dr, dy) || 1e-9;
    return { normal: [dy / length, -dr / length] as [number, number], length };
  });
  const rows: ReturnType<typeof profileRows> = [];
  let along = profile[0][1];
  profile.forEach(([radius, height], k) => {
    const [before, after] = [pieces[k - 1], pieces[k]];
    if (before) along += before.length;
    const isSmooth = before && after && before.normal[0] * after.normal[0] + before.normal[1] * after.normal[1] > SMOOTH_WITHIN;
    if (isSmooth) {
      // The longer neighbour counts more: cylinders stay straight up to the edge of a small chamfer
      const mixed = [0, 1].map(i => before.normal[i] * before.length + after.normal[i] * after.length);
      const size = Math.hypot(mixed[0], mixed[1]);
      rows.push({ radius, height, along, normal: [mixed[0] / size, mixed[1] / size], startsPiece: true });
      return;
    }
    if (before) rows.push({ radius, height, along, normal: before.normal, startsPiece: false });
    if (after) rows.push({ radius, height, along, normal: after.normal, startsPiece: true });
  });
  return rows;
}

function subdivided(profile: Profile, rowHeight: number): Profile {
  return profile.flatMap(([r, y], k) => {
    const next = profile[k + 1];
    if (!next) return [[r, y] as const];
    const steps = Math.max(1, Math.round(Math.hypot(next[0] - r, next[1] - y) / rowHeight));
    return Array.from({ length: steps }, (_, i) => [r + ((next[0] - r) * i) / steps, y + ((next[1] - y) * i) / steps] as const);
  });
}

const tintAt = (tint: Tint | undefined, height: number, heading: number): readonly [number, number, number] => {
  const value = tint?.(height, heading) ?? 1;
  return typeof value === 'number' ? [value, value, value] : value;
};

/** A body of revolution about the y axis. */
export function revolve(profile: Profile, { segments = 64, heading = 0, span = 360, rowHeight, tint }: RevolveOptions = {}): THREE.BufferGeometry {
  const rows = profileRows(rowHeight ? subdivided(profile, rowHeight) : profile);
  const steps = Math.max(1, Math.round((segments * span) / 360));
  const widest = profile.reduce((most, [r]) => Math.max(most, Math.abs(r)), 0);
  const [first, sweep] = [radians(heading - span / 2), radians(span)];
  const columns = steps + 1;
  const count = rows.length * columns;
  const [position, normal, uv, color] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2), new Float32Array(count * 3)];
  const index: number[] = [];
  rows.forEach((row, i) => {
    for (let j = 0; j < columns; j++) {
      const angle = first + (sweep * j) / steps;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      const k = i * columns + j;
      position.set([row.radius * sin, row.height, row.radius * cos], k * 3);
      normal.set([row.normal[0] * sin, row.normal[1], row.normal[0] * cos], k * 3);
      uv.set([angle * widest, row.along], k * 2);
      color.set(tintAt(tint, row.height, THREE.MathUtils.radToDeg(angle)), k * 3);
      if (row.startsPiece && i + 1 < rows.length && j < steps) index.push(k, k + 1, k + columns + 1, k, k + columns + 1, k + columns);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(index);
  // A closed turn has to hold a whole number of tiles, or the maps would show a seam
  geometry.userData.girth = widest * FULL_TURN;
  return geometry;
}

interface RibOptions {
  /** Part of each step that stands out. */
  share?: number;
  /** Leaves out the ribs at other headings, for walls of more than one colour. */
  isAt?: (heading: number) => boolean;
}

/** A wall of upright ribs, `count` of them, standing `depth` out from the radius. */
export function ribbedWall(bottom: number, top: number, base: number, height: number, count: number, depth: number, { share = 0.5, isAt = () => true }: RibOptions = {}): THREE.BufferGeometry {
  const [position, normal, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const step = FULL_TURN / count;
  const slope = (bottom - top) / height;
  const addPanel = (from: number, to: number, out0: number, out1: number) => {
    const at = position.length / 3;
    const chord: [number, number][] = [[from, out0], [to, out1]];
    const flat = ([angle, out]: [number, number], r: number) => [Math.sin(angle) * (r + out), Math.cos(angle) * (r + out)];
    const [[x0, z0], [x1, z1]] = chord.map(corner => flat(corner, bottom));
    const length = Math.hypot(x1 - x0, z1 - z0);
    const outward = [-(z1 - z0) / length, (x1 - x0) / length];
    for (const [r, y] of [[bottom, base], [top, base + height]]) {
      chord.forEach((corner, side) => {
        const [x, z] = flat(corner, r);
        position.push(x, y, z);
        normal.push(outward[0], slope, outward[1]);
        uv.push(corner[0] * bottom + side * (out1 - out0), y);
      });
    }
    index.push(at, at + 1, at + 3, at, at + 3, at + 2);
  };
  for (let k = 0; k < count; k++) {
    if (!isAt((k + 0.5) * (360 / count))) continue;
    const [start, rise] = [k * step, step * share];
    const lean = step * 0.06;
    addPanel(start, start + lean, 0, depth);
    addPanel(start + lean, start + rise - lean, depth, depth);
    addPanel(start + rise - lean, start + rise, depth, 0);
    addPanel(start + rise, start + step, 0, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Texture coordinates in metres for flat-sided parts: seen along whichever axis each face looks. */
function flatCoordinates(geometry: THREE.BufferGeometry): void {
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [Math.abs(normal.getX(k)), Math.abs(normal.getY(k)), Math.abs(normal.getZ(k))];
    const across = x > z ? position.getZ(k) : position.getX(k);
    uv.set(y > x && y > z ? [position.getX(k), position.getZ(k)] : [across, position.getY(k)], k * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const colour = new THREE.Color();

export class Kit {
  private readonly parts = new Map<SurfaceName, THREE.BufferGeometry[]>();
  private readonly extras: THREE.Mesh[] = [];
  private frame = new THREE.Matrix4();

  /** Everything added inside `build` is placed by `matrix`, relative to where the kit already is. */
  within(matrix: THREE.Matrix4, build: () => void): void {
    const outer = this.frame;
    this.frame = outer.clone().multiply(matrix);
    build();
    this.frame = outer;
  }

  /** Same, for the usual case: standing at a place, turned to a heading. */
  at([x, y, z]: Point, heading: number, build: () => void): void {
    this.within(new THREE.Matrix4().makeRotationY(radians(heading)).setPosition(x, y, z), build);
  }

  add(name: SurfaceName, hex: string, geometry: THREE.BufferGeometry, matrix = new THREE.Matrix4()): void {
    const placed = this.frame.clone().multiply(matrix);
    if (!geometry.attributes.uv || geometry.userData.girth === undefined && !geometry.userData.hasMetricUv) flatCoordinates(geometry);
    geometry.applyMatrix4(placed);
    const count = geometry.attributes.position.count;
    const { tile } = surface(name);
    const { girth } = geometry.userData;
    const perU = girth ? Math.max(1, Math.round(girth / tile[0])) / girth : 1 / tile[0];
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < count; k++) uv.setXY(k, uv.getX(k) * perU, uv.getY(k) / tile[1]);
    colour.set(hex);
    const colors = (geometry.attributes.color as THREE.BufferAttribute | undefined) ?? new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3);
    for (let k = 0; k < count; k++) colors.setXYZ(k, colors.getX(k) * colour.r, colors.getY(k) * colour.g, colors.getZ(k) * colour.b);
    geometry.setAttribute('color', colors);
    for (const key of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) geometry.deleteAttribute(key);
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, k) => k));
    geometry.userData = {};
    const list = this.parts.get(name);
    if (list) list.push(geometry);
    else this.parts.set(name, [geometry]);
  }

  /** A part with a material of its own, such as the sheet of markings. */
  addMesh(mesh: THREE.Mesh): void {
    mesh.geometry.applyMatrix4(this.frame);
    this.extras.push(mesh);
  }

  revolve(name: SurfaceName, hex: string, profile: Profile, options?: RevolveOptions): void {
    this.add(name, hex, revolve(profile, options));
  }

  ribs(name: SurfaceName, hex: string, [bottom, top]: readonly [number, number], base: number, height: number, count: number, depth: number, options?: RibOptions): void {
    const geometry = ribbedWall(bottom, top, base, height, count, depth, options);
    geometry.userData.hasMetricUv = true;
    this.add(name, hex, geometry);
  }

  /** A straight tube between two points, open at its ends. */
  tube(name: SurfaceName, hex: string, a: Point, b: Point, radius: number, endRadius = radius, segments = 12): void {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const direction = to.clone().sub(from);
    const length = direction.length();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    this.add(name, hex, revolve([[radius, 0], [endRadius, length]], { segments }), new THREE.Matrix4().compose(from, turn, new THREE.Vector3(1, 1, 1)));
  }

  /** A pipe that bends smoothly through all points. */
  pipe(name: SurfaceName, hex: string, points: readonly Point[], radius: number, segments = 10): void {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const length = curve.getLength();
    const geometry = new THREE.TubeGeometry(curve, Math.max(8, (points.length - 1) * 6), radius, segments);
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k) * radius * FULL_TURN, uv.getX(k) * length);
    geometry.userData.hasMetricUv = true;
    this.add(name, hex, geometry);
  }

  /** A block, turned to a heading: its size is across, up and outwards. */
  box(name: SurfaceName, hex: string, [x, y, z]: Point, size: Point, heading = 0): void {
    this.add(name, hex, new THREE.BoxGeometry(...size), new THREE.Matrix4().makeRotationY(radians(heading)).setPosition(x, y, z));
  }

  /** A flat outline (across, up) given some thickness, centred on it. */
  plate(name: SurfaceName, hex: string, outline: readonly (readonly [number, number])[], thickness: number, matrix?: THREE.Matrix4): void {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    this.add(name, hex, geometry.translate(0, 0, -thickness / 2), matrix);
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [name, geometries] of this.parts) {
      const merged = mergeGeometries(geometries);
      geometries.forEach(geometry => geometry.dispose());
      group.add(new THREE.Mesh(merged, surface(name).material));
    }
    for (const extra of this.extras) group.add(extra);
    group.traverse(part => { part.castShadow = part.receiveShadow = part instanceof THREE.Mesh; });
    return group;
  }
}

/** A place on a body: `radius` out from the axis at a heading and height. */
export const around = (radius: number, heading: number, height = 0): Point =>
  [Math.sin(radians(heading)) * radius, height, Math.cos(radians(heading)) * radius];

/** `count` headings spread evenly, the first at `start`. */
export const spread = (count: number, start = 0): number[] => Array.from({ length: count }, (_, k) => start + (k * 360) / count);
