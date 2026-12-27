/**
 * surroundings.ts
 *
 * Buildings and tanks at the place, outline and height that a laser scan
 * measured, or that the map has. Their roofs carry the photo; what their walls
 * look like nobody recorded, so those are plain sheet metal on a concrete base,
 * with doors of the usual size.
 */

import * as THREE from 'three';
import type { CloseNotes, Thing } from '@/lib/sites/closeup';
import { PHOTO_EXPOSURE } from '../ground-material';

const INTO_GROUND_M = 0.6;
const ROUND_SEGMENTS = 40;
const RIB_M = 0.3;
const RIB_LEAN = 0.42;
const BASE_M = { high: 0.45, out: 0.06 };
const CAP_M = { wide: 0.36, high: 0.12 };
const GATE_M = { wide: 4.2, high: 4.4, leastWall: 11, leastHeight: 5.4 };
const DOOR_M = { wide: 1, high: 2.1, leastWall: 2.6, leastHeight: 2.6 };
const DOOR_OUT_M = 0.05;
/** Balls of flat triangular panels on a low round base. */
const RADOME = { panels: 3, seamM: 0.07, foot: 0.72, intoGroundM: 2.5 };

class Surface {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  /** Corners counter-clockwise as seen from outside. */
  face(corners: readonly THREE.Vector3[], normal: THREE.Vector3 | readonly THREE.Vector3[], uvs: readonly [number, number][], triangles: readonly number[][] = [[0, 1, 2], [0, 2, 3]]): void {
    const first = this.positions.length / 3;
    corners.forEach((corner, k) => {
      const n = Array.isArray(normal) ? (normal as THREE.Vector3[])[k] : (normal as THREE.Vector3);
      this.positions.push(corner.x, corner.y, corner.z);
      this.normals.push(n.x, n.y, n.z);
      this.uvs.push(...uvs[k]);
    });
    triangles.forEach(triangle => this.indices.push(...triangle.map(k => first + k)));
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
type Flat = readonly [east: number, north: number];
const at = ([east, north]: Flat, y: number) => new THREE.Vector3(east, y, -north);

const isCounterClockwise = (outline: readonly Flat[]) =>
  outline.reduce((sum, [x, y], k) => {
    const [nextX, nextY] = outline[(k + 1) % outline.length];
    return sum + x * nextY - nextX * y;
  }, 0) > 0;

/** Upright walls around an outline; `isSmooth` rounds the light across corners. */
function addWalls(walls: Surface, outline: readonly Flat[], bottom: number, top: number, isSmooth = false): void {
  let along = 0;
  const outwards = (a: Flat, b: Flat) => new THREE.Vector3(b[1] - a[1], 0, b[0] - a[0]).normalize();
  outline.forEach((start, k) => {
    const [before, end, after] = [-1, 1, 2].map(step => outline[(k + step + outline.length) % outline.length]);
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const own = outwards(start, end);
    const [first, last] = isSmooth ? [outwards(before, start).add(own).normalize(), outwards(end, after).add(own).normalize()] : [own, own];
    walls.face(
      [at(start, bottom), at(end, bottom), at(end, top), at(start, top)], [first, last, last, first],
      [[along, bottom], [along + length, bottom], [along + length, top], [along, top]],
    );
    along += length;
  });
}

const PARAPET_M = 0.35;

/** A strip that sticks out of every wall between two heights: the base of the building, or the cap on its roof's edge. */
function addStrip(surface: Surface, outline: readonly Flat[], bottom: number, top: number, out: number, inwards: number): void {
  outline.forEach((start, k) => {
    const end = outline[(k + 1) % outline.length];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (length < 0.05) return;
    const [aheadX, aheadY] = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
    const corner = (along: number, sideways: number): Flat => [start[0] + aheadX * along + aheadY * sideways, start[1] + aheadY * along - aheadX * sideways];
    const [a, b, c, d] = [corner(-out, out), corner(length + out, out), corner(length + out, -inwards), corner(-out, -inwards)];
    addWalls(surface, [a, b, c, d], bottom, top);
    surface.face([at(a, top), at(b, top), at(c, top), at(d, top)], UP, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
}

/** On the longest wall: a gate where one fits, and a door. */
function addDoors(doors: Surface, outline: readonly Flat[], ground: number, height: number): void {
  const walls = outline.map((start, k) => ({ start, end: outline[(k + 1) % outline.length] }));
  const lengthOf = ({ start, end }: (typeof walls)[number]) => Math.hypot(end[0] - start[0], end[1] - start[1]);
  const longest = walls.reduce((best, wall) => (lengthOf(wall) > lengthOf(best) ? wall : best));
  const length = lengthOf(longest);
  const [aheadX, aheadY] = [(longest.end[0] - longest.start[0]) / length, (longest.end[1] - longest.start[1]) / length];
  const add = (middle: number, { wide, high }: { wide: number; high: number }) => {
    const corner = (along: number, sideways: number): Flat => [longest.start[0] + aheadX * along + aheadY * sideways, longest.start[1] + aheadY * along - aheadX * sideways];
    const [left, right] = [middle - wide / 2, middle + wide / 2];
    addWalls(doors, [corner(left, DOOR_OUT_M + BASE_M.out), corner(right, DOOR_OUT_M + BASE_M.out), corner(right, 0), corner(left, 0)], ground - INTO_GROUND_M, ground + high);
  };
  const hasGate = length >= GATE_M.leastWall && height >= GATE_M.leastHeight;
  if (hasGate) add(length * 0.5, GATE_M);
  if (length >= DOOR_M.leastWall && height >= DOOR_M.leastHeight) add(hasGate ? length * 0.5 + GATE_M.wide : length * 0.35, DOOR_M);
}

/** Fine ribs that run up the walls, as on sheet metal. */
function ribbedNormals(): THREE.Texture {
  const width = 32;
  const data = new Uint8Array(width * 4);
  for (let x = 0; x < width; x++) {
    const phase = x / width;
    const lean = phase > 0.1 && phase < 0.22 ? -RIB_LEAN : phase > 0.38 && phase < 0.5 ? RIB_LEAN : 0;
    data.set([Math.round(127.5 + lean * 127), 128, Math.round(127.5 + Math.sqrt(1 - lean * lean) * 127), 255], x * 4);
  }
  const texture = new THREE.DataTexture(data, width, 1);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / RIB_M, 1);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function buildSurroundings({ at: middle, size, things }: CloseNotes, photo: THREE.Texture | null) {
  const [walls, roofs, tanks, concrete, doors, seams] = Array.from({ length: 6 }, () => new Surface());
  const onPhoto = ([east, north]: Flat): [number, number] => [east / size + 0.5, north / size + 0.5];
  const circle = ([east, north, radius]: readonly [number, number, number]): Flat[] =>
    Array.from({ length: ROUND_SEGMENTS }, (_, k) => {
      const angle = (k / ROUND_SEGMENTS) * 2 * Math.PI;
      return [east + Math.cos(angle) * radius, north + Math.sin(angle) * radius];
    });
  const addRoof = (outline: readonly Flat[], height: number) => {
    const triangles = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
    roofs.face(outline.map(point => at(point, height)), UP, outline.map(onPhoto), triangles);
  };
  const addLying = ({ lying: [from, to], width, peak, ground }: Extract<Thing, { lying: unknown }>) => {
    const radius = width / 2;
    const [start, end] = [at(from, peak - radius), at(to, peak - radius)];
    const axis = end.clone().sub(start).normalize();
    const side = new THREE.Vector3().crossVectors(axis, UP).normalize();
    const around = (angle: number) => UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    const domes = [-1, -0.94, -0.75, -0.45, 0, 0.45, 0.75, 0.94, 1]; // rounded ends, as pressure tanks have
    const length = start.distanceTo(end);
    const profile = domes.map(t => ({ along: t < 0 ? (t + 1) * radius * 0.5 : length - (1 - t) * radius * 0.5, r: radius * Math.sqrt(Math.max(0, 1 - t * t)) }));
    const rings = [...profile.slice(0, 4), { along: radius * 0.5, r: radius }, { along: length - radius * 0.5, r: radius }, ...profile.slice(5)];
    for (let k = 0; k < rings.length - 1; k++) {
      const [a, b] = [rings[k], rings[k + 1]];
      const lean = (a.r - b.r) / Math.max(1e-3, b.along - a.along);
      for (let s = 0; s < ROUND_SEGMENTS; s++) {
        const [one, two] = [around((s / ROUND_SEGMENTS) * 2 * Math.PI), around(((s + 1) / ROUND_SEGMENTS) * 2 * Math.PI)];
        const point = (ring: typeof a, out: THREE.Vector3) => start.clone().addScaledVector(axis, ring.along).addScaledVector(out, ring.r);
        const tilt = (out: THREE.Vector3) => out.clone().addScaledVector(axis, lean).normalize();
        tanks.face([point(a, one), point(a, two), point(b, two), point(b, one)], [tilt(one), tilt(two), tilt(two), tilt(one)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
    // Saddles
    for (const share of [0.2, 0.8]) {
      const foot = start.clone().lerp(end, share);
      const [half, thick] = [side.clone().multiplyScalar(radius * 0.8), axis.clone().multiplyScalar(0.25)];
      const corner = (s: number, t: number): Flat => { const p = foot.clone().addScaledVector(half, s).addScaledVector(thick, t); return [p.x, -p.z]; };
      addWalls(walls, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].reverse(), ground - INTO_GROUND_M, peak - radius * 1.3);
    }
  };
  const addRadome = ([east, north, radius]: readonly [number, number, number], ground: number, top: number) => {
    const middle = new THREE.Vector3(east, top - radius, -north);
    const corners = new THREE.IcosahedronGeometry(1, RADOME.panels).getAttribute('position');
    for (let k = 0; k < corners.count; k += 3) {
      const panel = [k, k + 1, k + 2].map(i => new THREE.Vector3().fromBufferAttribute(corners, i));
      const facing = panel[0].clone().add(panel[1]).add(panel[2]).normalize();
      if (middle.y + facing.y * radius < ground - RADOME.intoGroundM) continue;
      const heart = panel[0].clone().add(panel[1]).add(panel[2]).divideScalar(3);
      const place = (corner: THREE.Vector3, size: number) => corner.clone().multiplyScalar(size).add(middle);
      const inset = 1 - (RADOME.seamM * 2 * (RADOME.panels + 1)) / radius;
      tanks.face(panel.map(corner => place(heart.clone().lerp(corner, inset), radius)), facing, [[0, 0], [1, 0], [0, 1]], [[0, 1, 2]]);
      seams.face(panel.map(corner => place(corner, radius * 0.996)), facing, [[0, 0], [1, 0], [0, 1]], [[0, 1, 2]]);
    }
    addWalls(concrete, circle([east, north, radius * RADOME.foot]), ground - RADOME.intoGroundM, middle.y - radius * 0.62, true);
  };
  for (const thing of things) {
    const bottom = thing.ground - INTO_GROUND_M;
    if ('lying' in thing) addLying(thing);
    else if ('round' in thing && thing.isDome) addRadome(thing.round, thing.ground, thing.top);
    else if ('round' in thing) {
      const outline = circle(thing.round);
      addWalls(tanks, outline, bottom, thing.top, true);
      addRoof(outline, thing.top);
    } else {
      const outline = isCounterClockwise(thing.outline) ? thing.outline : [...thing.outline].reverse();
      addWalls(walls, outline, bottom, thing.top + PARAPET_M);
      addWalls(walls, [...outline].reverse(), thing.top, thing.top + PARAPET_M);
      addStrip(concrete, outline, bottom, thing.ground + BASE_M.high, BASE_M.out, 0);
      addStrip(concrete, outline, thing.top + PARAPET_M - CAP_M.high, thing.top + PARAPET_M + 0.02, 0.04, CAP_M.wide);
      addDoors(doors, outline, thing.ground, thing.top - thing.ground);
      addRoof(outline, thing.top);
    }
  }

  const ribs = ribbedNormals();
  const materials = {
    wall: new THREE.MeshStandardMaterial({ color: '#c9cac6', roughness: 0.62, metalness: 0.05, normalMap: ribs }),
    roof: new THREE.MeshStandardMaterial({ color: photo ? new THREE.Color().setScalar(1 / PHOTO_EXPOSURE) : '#b9b8b2', map: photo, roughness: 0.85 }),
    tank: new THREE.MeshStandardMaterial({ color: '#e9eaea', roughness: 0.42 }),
    concrete: new THREE.MeshStandardMaterial({ color: '#a5a39b', roughness: 0.92 }),
    door: new THREE.MeshStandardMaterial({ color: '#6f7a80', roughness: 0.5, metalness: 0.2 }),
  };
  const object = new THREE.Group();
  object.position.set(middle[0], 0, -middle[1]);
  object.add(walls.mesh(materials.wall), roofs.mesh(materials.roof), tanks.mesh(materials.tank), concrete.mesh(materials.concrete), doors.mesh(materials.door), seams.mesh(materials.door));
  return {
    object,
    dispose() {
      object.children.forEach(child => (child as THREE.Mesh).geometry.dispose());
      Object.values(materials).forEach(material => material.dispose());
      ribs.dispose();
    },
  };
}
