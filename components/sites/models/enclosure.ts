/** Buildings that protect telescopes: domes, turning cylinders and boxes. */

import * as THREE from 'three';
import { Assembly, CONCRETE, DARK, GREY, paint, ring, type Point } from './assembly';

export interface EnclosureSpec {
  shape: 'dome' | 'cylinder' | 'octagon' | 'box' | 'geodesic';
  /** Of the turning part. */
  diameter: number;
  /** From the ground to the top. */
  height: number;
  /** Height of the fixed building below. */
  base: number;
  baseDiameter?: number;
  slit?: number;
  skin?: 'white' | 'silver' | 'grey';
  /** Raised seams between the skin's panels. */
  ribs?: number;
}

export interface EnclosureModel {
  object: THREE.Group;
  /** Shutters open at night. */
  setOpen(isOpen: boolean): void;
}

const SKINS = {
  white: paint('#eef0ef', { roughness: 0.5 }),
  silver: paint('#c6ccce', { roughness: 0.55, metalness: 0.6 }),
  grey: paint('#aeb5b9', { roughness: 0.5, metalness: 0.35 }),
};
const INSIDE = paint('#0b0c0e', { roughness: 1 });
const WALL = paint('#e3e1da', { roughness: 0.85 });

/** Everything that differs between an open and a closed shutter goes into its own assembly. */
interface Shutters {
  closed: Assembly;
  open: Assembly;
}

function finish(fixed: Assembly, { closed, open }: Shutters): EnclosureModel {
  const object = new THREE.Group();
  const [shut, opened] = [closed.build(), open.build()];
  opened.visible = false;
  object.add(fixed.build(), shut, opened);
  return { object, setOpen(isOpen) { shut.visible = !isOpen; opened.visible = isOpen; } };
}

/** A strip of a sphere that runs from behind the top down to the front edge, `width` metres wide. */
function strip(radius: number, width: number, fromAngle: number, toAngle: number): THREE.BufferGeometry {
  const [steps, across] = [30, 6];
  const [positions, normals, indices]: number[][] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const angle = fromAngle + ((toAngle - fromAngle) * i) / steps;
    for (let j = 0; j <= across; j++) {
      const x = (j / across - 0.5) * width;
      const r = Math.sqrt(radius * radius - x * x);
      const [y, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
      positions.push(x, y, z);
      normals.push(x / radius, y / radius, z / radius);
      if (i < steps && j < across) {
        const k = i * (across + 1) + j;
        indices.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

function fixedBuilding(build: Assembly, { base, diameter, baseDiameter = diameter * 0.96 }: EnclosureSpec): void {
  const r = baseDiameter / 2;
  build.tube(WALL, [0, -2, 0], [0, base, 0], r * 1.01, r, 64);
  build.tube(CONCRETE, [0, -2, 0], [0, 0.5, 0], r * 1.06, r * 1.06, 64);
}

function dome(spec: EnclosureSpec): EnclosureModel {
  const { diameter, height, base, slit = diameter * 0.22, skin = 'white', ribs = 0 } = spec;
  const fixed = new Assembly();
  const r = diameter / 2;
  const centre = height - r; // more than half a ball when this is above the building
  const cover = SKINS[skin];
  fixedBuilding(fixed, spec);
  // Walkway round the foot of the dome
  fixed.lathe(GREY, [[r * 0.98, base - 0.25], [r + 1.1, base - 0.25], [r + 1.1, base], [r * 0.98, base]], [0, 0, 0], 72);
  ring(48, r + 1.05, base).forEach((post, k, all) => {
    const next = all[(k + 1) % all.length];
    fixed.beam(GREY, post, [post[0], base + 1.1, post[2]], 0.07).beam(GREY, [post[0], base + 1.1, post[2]], [next[0], base + 1.1, next[2]], 0.07);
  });
  const lowest = Math.acos(Math.max(-0.95, Math.min(0, (base - centre) / r)));
  fixed.at(cover, new THREE.SphereGeometry(r, 72, 36, 0, 2 * Math.PI, 0, lowest), [0, centre, 0]);
  if (centre > base && lowest > Math.PI * 0.9) fixed.tube(cover, [0, base, 0], [0, centre, 0], r, r, 72);
  for (let k = 0; k < ribs; k++) {
    const turn = (k / ribs) * Math.PI * 2;
    fixed.add(GREY, strip(r * 1.006, diameter * 0.007, 0.12, lowest), new THREE.Matrix4().makeRotationY(turn).setPosition(0, centre, 0));
  }
  const front = Math.min(lowest, Math.PI * 0.47);
  const place = new THREE.Matrix4().setPosition(0, centre, 0);
  // Arched beams on both sides of the slit carry the shutter
  for (const side of [-1, 1]) {
    fixed.add(cover, strip(r * 1.022, 0.9, -front * 0.98, front), new THREE.Matrix4().makeTranslation(side * (slit / 2 + 0.4), centre, 0));
  }
  const closed = new Assembly().add(cover, strip(r * 1.014, slit, -0.5, front), place);
  const open = new Assembly().add(INSIDE, strip(r * 1.006, slit, -0.2, front), place).add(cover, strip(r * 1.03, slit, -front * 0.98, -0.2), place);
  return finish(fixed, { closed, open });
}

/** The Unit Telescopes on Paranal and Subaru: a turning cylinder with a flat top. */
function cylinder(spec: EnclosureSpec): EnclosureModel {
  const { diameter, height, base, slit = diameter * 0.32, skin = 'silver' } = spec;
  const fixed = new Assembly();
  const r = diameter / 2;
  const cover = SKINS[skin];
  fixedBuilding(fixed, spec);
  fixed.lathe(cover, [[r, base], [r, height - r * 0.12], [r * 0.9, height], [0, height]], [0, 0, 0], 72);
  fixed.lathe(GREY, [[r * 0.98, base - 0.2], [r + 0.9, base - 0.2], [r + 0.9, base + 0.1], [r * 0.98, base + 0.1]], [0, 0, 0], 72);
  // Louvres let the night wind through
  const rows = 4;
  for (let row = 0; row < rows; row++) {
    ring(28, r + 0.05, base + (height - base) * (0.12 + row * 0.17)).forEach(([x, y, z]) => {
      if (z > 0 && Math.abs(x) < slit * 0.75) return;
      fixed.box(DARK, [x, y, z], [diameter * 0.075, (height - base) * 0.075, 0.12], Math.atan2(x, z));
    });
  }
  const depth = Math.sqrt(r * r - (slit / 2) ** 2);
  const doorHeight = height - base;
  const door = (build: Assembly, offset: number) => {
    for (const side of [-1, 1]) build.box(cover, [side * (slit / 4 + offset), base + doorHeight / 2 + 0.4, depth + r * 0.1], [slit / 2, doorHeight, r * 0.12]);
  };
  const closed = new Assembly();
  door(closed, 0);
  const open = new Assembly().box(INSIDE, [0, base + doorHeight / 2, depth + r * 0.04], [slit, doorHeight * 0.97, 0.2]).box(INSIDE, [0, height + 0.05, r * 0.4], [slit, 0.15, r * 1.1]);
  door(open, slit * 0.52);
  return finish(fixed, { closed, open });
}

/** Flat-sided enclosures such as the NTT's and the Magellan telescopes'. */
function octagon(spec: EnclosureSpec): EnclosureModel {
  const { diameter, height, base, slit = diameter * 0.34, skin = 'grey' } = spec;
  const fixed = new Assembly();
  const r = diameter / 2;
  const cover = SKINS[skin];
  fixedBuilding(fixed, spec);
  const wall = height - base;
  const prism = new THREE.CylinderGeometry(r * 0.96, r, wall, 8).toNonIndexed();
  prism.computeVertexNormals();
  fixed.at(cover, prism, [0, base + wall / 2, 0], Math.PI / 8);
  const depth = r * Math.cos(Math.PI / 8);
  const door = (build: Assembly, offset: number) => {
    for (const side of [-1, 1]) build.box(cover, [side * (slit / 4 + offset), base + wall * 0.53, depth + 0.5], [slit / 2, wall * 1.03, 0.8]);
  };
  const closed = new Assembly();
  door(closed, 0);
  const open = new Assembly().box(INSIDE, [0, base + wall / 2, depth + 0.1], [slit, wall * 0.96, 0.2]);
  door(open, slit * 0.52);
  return finish(fixed, { closed, open });
}

/** The Large Binocular Telescope: a box with two tall slits side by side. */
function box(spec: EnclosureSpec): EnclosureModel {
  const { diameter, height, base, slit = diameter * 0.3 } = spec;
  const fixed = new Assembly();
  const cover = paint('#dbe4ea', { roughness: 0.5, metalness: 0.15 });
  fixedBuilding(fixed, spec);
  const wall = height - base;
  const depth = diameter * 0.82;
  fixed.box(cover, [0, base + wall / 2, 0], [diameter, wall, depth]);
  for (let k = 1; k < 9; k++) fixed.box(GREY, [0, base + (wall * k) / 9, 0], [diameter + 0.08, 0.12, depth + 0.08]);
  const [closed, open] = [new Assembly(), new Assembly()];
  for (const side of [-1, 1]) {
    const x = side * diameter * 0.24;
    closed.box(paint('#c9d3da', { roughness: 0.45, metalness: 0.3 }), [x, base + wall * 0.55, depth / 2 + 0.2], [slit, wall * 0.86, 0.5]);
    open.box(INSIDE, [x, base + wall * 0.55, depth / 2 + 0.1], [slit, wall * 0.86, 0.25]).box(INSIDE, [x, height + 0.06, depth * 0.1], [slit, 0.15, depth * 0.78]);
  }
  return finish(fixed, { closed, open });
}

/** SALT and the Hobby-Eberly Telescope: a ball of triangles. */
function geodesic(spec: EnclosureSpec): EnclosureModel {
  const { diameter, height, base, slit = diameter * 0.4 } = spec;
  const fixed = new Assembly();
  const r = diameter / 2;
  const centre = Math.max(base, height - r);
  fixedBuilding(fixed, spec);
  if (centre > base) fixed.tube(SKINS.silver, [0, base, 0], [0, centre, 0], r, r, 48);
  const ball = new THREE.IcosahedronGeometry(r, 3);
  const { position } = ball.attributes;
  const [positions, normals]: number[][] = [[], []];
  const [a, b, c, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
    if (Math.min(a.y, b.y, c.y) < -r * 0.06) continue;
    normal.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    [a, b, c].forEach(corner => { positions.push(corner.x, corner.y, corner.z); normals.push(normal.x, normal.y, normal.z); });
    const lift = (p: THREE.Vector3): Point => [p.x * 1.003, p.y * 1.003 + centre, p.z * 1.003];
    fixed.beam(GREY, lift(a), lift(b), 0.1).beam(GREY, lift(b), lift(c), 0.1);
  }
  ball.dispose();
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shell.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  fixed.at(SKINS.silver, shell, [0, centre, 0]);
  const place = new THREE.Matrix4().setPosition(0, centre, 0);
  const closed = new Assembly().add(SKINS.silver, strip(r * 1.02, slit, -0.3, Math.PI * 0.42), place);
  const open = new Assembly().add(INSIDE, strip(r * 1.01, slit, -0.2, Math.PI * 0.42), place);
  return finish(fixed, { closed, open });
}

const SHAPES = { dome, cylinder, octagon, box, geodesic };
export const buildEnclosure = (spec: EnclosureSpec): EnclosureModel => SHAPES[spec.shape](spec);

/** The ball of flat panels that keeps wind and ice off an antenna. */
export function buildRadome(diameter: number): THREE.Group {
  const build = new Assembly();
  const r = diameter / 2;
  const centre = r * 0.9 + diameter * 0.12;
  build.tube(CONCRETE, [0, -1, 0], [0, diameter * 0.14, 0], r * 0.62, r * 0.62, 32);
  const ball = new THREE.IcosahedronGeometry(r, 3);
  build.at(paint('#f3f4f3', { roughness: 0.6 }), ball, [0, centre, 0]);
  const { position } = new THREE.IcosahedronGeometry(r * 1.002, 3).attributes;
  const corner = (i: number): Point => [position.getX(i), position.getY(i) + centre, position.getZ(i)];
  for (let i = 0; i < position.count; i += 3) build.beam(paint('#c9cdcd'), corner(i), corner(i + 1), diameter * 0.004);
  return build.build();
}
