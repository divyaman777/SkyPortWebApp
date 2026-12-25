/**
 * Spacecraft without a public 3D model, built from published dimensions
 * (metres, body axes: +X forward, -Y to Earth, +Z to starboard). Sizes are
 * right; small fittings are plausible rather than exact.
 *
 * Each has hinges like those in nasa-models.mjs, except that parts name their
 * joint directly.
 */

import * as THREE from 'three';

const WHITE = [0.8, 0.79, 0.76];
const GREY = [0.42, 0.42, 0.42];
const DARK = [0.045, 0.045, 0.05];
const SILVER = [0.72, 0.73, 0.75];
const GOLD = [0.8, 0.53, 0.17];
const CELLS = [0.02, 0.032, 0.085];
const COPPER = [0.62, 0.33, 0.13];

/** Collects parts; every add() is one shape with a surface and a colour. */
class Builder {
  parts = [];

  add(geometry, surface, colour, { at = [0, 0, 0], turn = [0, 0, 0], hinge = -1 } = {}) {
    const placed = geometry.clone().applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
    const count = placed.attributes.position.count;
    this.parts.push({
      name: surface,
      surface,
      colour,
      hinge,
      positions: Float32Array.from(placed.attributes.position.array),
      normals: Float32Array.from(placed.attributes.normal.array),
      indices: placed.index ? Uint32Array.from(placed.index.array) : Uint32Array.from({ length: count }, (_, i) => i),
    });
    return this;
  }

  box([x, y, z], surface, colour, options) {
    return this.add(new THREE.BoxGeometry(x, y, z), surface, colour, options);
  }

  /** A cylinder or cone along an axis. */
  tube(radius, length, surface, colour, { axis = 'x', endRadius = radius, sides = 40, ...options } = {}) {
    const geometry = new THREE.CylinderGeometry(endRadius, radius, length, sides);
    if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
    if (axis === 'z') geometry.rotateX(Math.PI / 2);
    return this.add(geometry, surface, colour, options);
  }

  /** A body of revolution about X from [x, radius] pairs. */
  lathe(profile, surface, colour, { sides = 56, ...options } = {}) {
    const points = [];
    // Repeat each corner so that edges stay crisp
    profile.forEach(([x, r], i) => { points.push(new THREE.Vector2(r, x)); if (i && i < profile.length - 1) points.push(new THREE.Vector2(r, x)); });
    const segments = [];
    for (let i = 0; i < points.length; i += 2) segments.push(new THREE.LatheGeometry([points[i], points[i + 1]], sides));
    for (const segment of segments) this.add(segment.rotateZ(-Math.PI / 2), surface, colour, options);
    return this;
  }

  /** A straight rod between two points. */
  rod(from, to, radius, surface, colour, { hinge = -1, sides = 8 } = {}) {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const direction = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    return this.add(geometry, surface, colour, { at: a.add(b).multiplyScalar(0.5).toArray(), hinge });
  }

  /** A parabolic dish with its feed, looking along +Y before `turn`. */
  dish(radius, { at, turn = [0, 0, 0], colour = WHITE }) {
    const depth = radius * 0.35;
    const curve = Array.from({ length: 9 }, (_, i) => new THREE.Vector2((radius * i) / 8, depth * (i / 8) ** 2));
    const move = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
    const place = offset => new THREE.Vector3(0, offset, 0).applyMatrix4(move).add(new THREE.Vector3(...at)).toArray();
    this.add(new THREE.LatheGeometry(curve, 36), 'paint', colour, { at, turn });
    this.add(new THREE.CylinderGeometry(radius * 0.07, radius * 0.12, radius * 0.3, 14), 'metal', SILVER, { at: place(radius * 0.75), turn });
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * Math.PI) / 3;
      const rim = new THREE.Vector3(Math.cos(angle) * radius * 0.85, depth * 0.72, Math.sin(angle) * radius * 0.85).applyMatrix4(move).add(new THREE.Vector3(...at));
      this.rod(rim.toArray(), place(radius * 0.8), radius * 0.018, 'metal', SILVER);
    }
    return this;
  }

  /**
   * A solar wing lying flat (+Y sunward), made of separate panels.
   * `along` is the axis it stretches out on, from `from` to `to`.
   */
  wing({ along, from, to, width, panels, hinge, centre = 0, colour = CELLS, back = GREY, thickness = 0.03, height = 0 }) {
    const length = Math.abs(to - from) / panels;
    const sign = Math.sign(to - from);
    const gap = Math.min(0.06, length * 0.04);
    for (let i = 0; i < panels; i++) {
      const middle = from + sign * length * (i + 0.5);
      const size = along === 'z' ? [width, thickness, length - gap] : [length - gap, thickness, width];
      const at = y => (along === 'z' ? [centre, height + y, middle] : [middle, height + y, centre]);
      this.box(size, 'paint', back, { at: at(0), hinge });
      this.box([size[0] * 0.97, 0.012, size[2] * 0.97], 'cells', colour, { at: at(thickness / 2 + 0.012), hinge });
    }
    const [end, start] = [to, from];
    const line = (offset, radius) => {
      const point = p => (along === 'z' ? [centre + offset, height - thickness, p] : [p, height - thickness, centre + offset]);
      this.rod(point(start), point(end), radius, 'metal', SILVER, { hinge });
    };
    line(0, thickness * 1.1);
    return this;
  }
}

// ─── Tiangong ────────────────────────────────────────────────
/** White insulated hull with seams, handrails and equipment boxes, along X from 0. */
function chineseModule(b, { length, radius = 2.1, at, turn, neck = 1.4 }) {
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
  const inner = new Builder();
  const wide = length * 0.56;
  inner.lathe([[0, neck * 0.55], [0.25, neck], [1.6, neck], [2.5, radius], [2.5 + wide, radius], [3.3 + wide, neck * 1.05], [length - 0.5, neck * 1.05], [length, neck * 0.7]], 'paint', WHITE);
  for (const [x, r] of [[2.52, radius], [2.5 + wide * 0.33, radius], [2.5 + wide * 0.66, radius], [2.48 + wide, radius], [1.55, neck], [length - 0.6, neck * 1.05]]) {
    inner.tube(r + 0.035, 0.1, 'metal', SILVER, { at: [x, 0, 0], sides: 56 });
  }
  // Radiator strips let into the hull
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * 2 * Math.PI + 0.2;
    inner.box([wide * 0.27, 0.05, 0.95], 'paint', [0.62, 0.63, 0.64], {
      at: [2.5 + wide * 0.165 + (i % 3) * wide * 0.33, Math.cos(angle) * (radius + 0.01), Math.sin(angle) * (radius + 0.01)], turn: [angle, 0, 0] });
  }
  // Yellow-green handrails for spacewalkers
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * 2 * Math.PI + 0.5;
    const [y, z] = [Math.cos(angle) * (radius + 0.12), Math.sin(angle) * (radius + 0.12)];
    inner.rod([2.8, y, z], [2.2 + wide, y, z], 0.03, 'paint', [0.62, 0.55, 0.16], { sides: 5 });
  }
  // Boxes, vents and thruster blocks (a fixed pattern, not random)
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.399963;
    const onNeck = i % 4 === 0;
    const r = onNeck ? neck * 1.05 : radius;
    const x = onNeck ? length - 1.1 - (i % 8) * 0.12 : 2.9 + ((i * 0.618) % 1) * (wide - 0.8);
    const size = [0.28 + ((i * 7) % 5) * 0.1, 0.16 + ((i * 3) % 4) * 0.05, 0.25 + ((i * 5) % 4) * 0.1];
    inner.box(size, i % 5 === 0 ? 'foil' : 'paint', i % 5 === 0 ? GOLD : i % 3 ? [0.7, 0.69, 0.66] : GREY, {
      at: [x, Math.cos(angle) * (r + size[1] / 2), Math.sin(angle) * (r + size[1] / 2)], turn: [angle, 0, 0] });
  }
  for (const angle of [1.1, 2.2, 4.3]) {
    inner.tube(0.26, 0.08, 'mirror', [0.05, 0.06, 0.08], { axis: 'y', at: [3.4 + angle, Math.cos(angle) * radius, Math.sin(angle) * radius], turn: [angle, 0, 0], sides: 20 });
  }
  const normalFrame = new THREE.Matrix3().getNormalMatrix(frame);
  for (const part of inner.parts) {
    const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < part.positions.length; i += 3) {
      p.fromArray(part.positions, i).applyMatrix4(frame).toArray(part.positions, i);
      n.fromArray(part.normals, i).applyMatrix3(normalFrame).normalize().toArray(part.normals, i);
    }
    b.parts.push(part);
  }
}

/** A flexible roll-out wing: thin blankets either side of a lattice mast. */
function flexibleWing(b, { hinge, x, from, to, width }) {
  const sign = Math.sign(to - from);
  for (const side of [-1, 1]) {
    const blanket = (width - 0.5) / 2;
    const pleats = 22;
    const pleat = Math.abs(to - from) / pleats;
    for (let i = 0; i < pleats; i++) {
      const at = y => [x + from + sign * pleat * (i + 0.5), y, side * (0.25 + blanket / 2)];
      b.box([pleat * 0.975, 0.02, blanket], 'foil', COPPER, { at: at(0), hinge });
      b.box([pleat * 0.93, 0.008, blanket * 0.96], 'cells', CELLS, { at: at(0.015), hinge });
    }
  }
  const bays = 26;
  const bay = (to - from) / bays;
  for (let i = 0; i < bays; i++) {
    const [a, c] = [x + from + bay * i, x + from + bay * (i + 1)];
    for (const z of [-0.14, 0.14]) {
      b.rod([a, -0.12, z], [c, -0.12, -z], 0.014, 'metal', SILVER, { hinge, sides: 4 });
      b.rod([a, -0.12, z], [c, -0.12, z], 0.02, 'metal', SILVER, { hinge, sides: 5 });
    }
  }
  b.box([0.22, 0.2, width], 'paint', WHITE, { at: [x + to, 0, 0], hinge });
  b.box([0.35, 0.3, width], 'paint', WHITE, { at: [x + from, 0, 0], hinge });
}

const LAB_WING_Z = 17.6;
const HUB_X = 8.2;

function buildTiangong() {
  const b = new Builder();
  // Tianhe core, its docking hub at the front
  chineseModule(b, { length: 15.2, at: [-9.2, 0, 0], turn: [0, 0, 0] });
  b.add(new THREE.SphereGeometry(1.55, 40, 28), 'paint', WHITE, { at: [HUB_X - 1.2, 0, 0] });
  b.tube(0.85, 0.7, 'metal', SILVER, { at: [HUB_X + 0.6, 0, 0] });
  for (const y of [1.7, -1.7]) b.tube(0.8, 0.6, 'metal', SILVER, { axis: 'y', at: [HUB_X - 1.2, y, 0] });
  // Wentian (starboard here) and Mengtian labs form the T
  chineseModule(b, { length: 17.4, at: [HUB_X - 1.2, 0, 1.4], turn: [0, -Math.PI / 2, 0] });
  chineseModule(b, { length: 17.4, at: [HUB_X - 1.2, 0, -1.4], turn: [0, Math.PI / 2, 0] });
  // Lab wings: 55 m tip to tip, turning on two axes
  [[1, 0, 1, 2], [-1, 3, 4, 5]].forEach(([side, alpha, ahead, astern]) => {
    b.tube(0.55, 1.4, 'metal', SILVER, { axis: 'z', at: [HUB_X - 1.2, 0, side * (LAB_WING_Z + 1)], hinge: alpha });
    b.box([1.6, 0.9, 0.9], 'paint', WHITE, { at: [HUB_X - 1.2, 0, side * (LAB_WING_Z + 1.9)], hinge: alpha });
    for (const [hinge, sign] of [[ahead, 1], [astern, -1]]) {
      const before = b.parts.length;
      flexibleWing(b, { hinge, x: HUB_X - 1.2, from: sign * 1.2, to: sign * 27.2, width: 4.6 });
      for (const part of b.parts.slice(before)) for (let i = 2; i < part.positions.length; i += 3) part.positions[i] += side * (LAB_WING_Z + 1.9);
    }
  });
  // Tianhe's own smaller wings, near the back
  for (const sign of [1, -1]) {
    b.rod([-6.6, 0, sign * 1.4], [-6.6, 0, sign * 2.4], 0.12, 'metal', SILVER, { hinge: 6 });
    b.wing({ along: 'z', from: sign * 2.4, to: sign * 12.6, width: 2.6, panels: 12, hinge: 6, centre: -6.6, back: COPPER, thickness: 0.025 });
  }
  // Shenzhou on the Earth-facing port
  const ship = [HUB_X - 1.2, -2.0, 0];
  const down = (r1, r2, y, h, surface, colour) => b.tube(r2, h, surface, colour, { axis: 'y', endRadius: r1, at: [ship[0], ship[1] - y, 0] });
  down(0.7, 1.12, 0.5, 0.9, 'foil', GREY);
  down(1.12, 1.12, 1.8, 1.7, 'foil', GREY);
  down(0.75, 1.25, 3.7, 1.9, 'paint', [0.36, 0.35, 0.32]);
  down(1.25, 1.25, 5.9, 2.5, 'paint', WHITE);
  down(1.25, 1.4, 7.4, 0.5, 'paint', GREY);
  for (const sign of [1, -1]) b.wing({ along: 'x', from: ship[0] + sign * 1.5, to: ship[0] + sign * 8.3, width: 2.0, panels: 4, hinge: -1, height: ship[1] - 6.4 });
  // Tianzhou cargo ship at the back
  b.lathe([[-19.6, 1.1], [-19.4, 1.4], [-16.2, 1.4], [-15.8, 1.68], [-10.4, 1.68], [-9.5, 0.9]], 'paint', WHITE);
  for (const x of [-16.1, -13.2, -10.6]) b.tube(1.71, 0.08, 'metal', SILVER, { at: [x, 0, 0] });
  for (let i = 0; i < 4; i++) b.tube(0.2, 0.5, 'metal', DARK, { at: [-19.8, Math.cos(i * 1.571 + 0.785) * 0.7, Math.sin(i * 1.571 + 0.785) * 0.7], endRadius: 0.1, sides: 16 });
  for (const sign of [1, -1]) b.wing({ along: 'z', from: sign * 1.9, to: sign * 7.4, width: 2.1, panels: 4, hinge: 7, centre: -17.6 });
  // The 10 m arm, folded along the core
  const elbow = [-0.6, 3.6, 0.9];
  b.rod([4.4, 2.2, 0.9], elbow, 0.17, 'paint', WHITE).rod(elbow, [-4.8, 2.4, 1.2], 0.17, 'paint', WHITE);
  for (const joint of [[4.4, 2.2, 0.9], elbow, [-4.8, 2.4, 1.2]]) b.add(new THREE.SphereGeometry(0.32, 18, 12), 'metal', SILVER, { at: joint });
  // Relay dishes
  b.rod([-3.2, 2.0, -0.6], [-3.2, 3.6, -1.2], 0.05, 'metal', SILVER).dish(0.75, { at: [-3.2, 3.6, -1.2], turn: [-0.5, 0, 0.3] });
  b.rod([HUB_X - 1.2, 2.0, 11], [HUB_X - 1.2, 3.3, 11], 0.05, 'metal', SILVER).dish(0.6, { at: [HUB_X - 1.2, 3.3, 11], turn: [0.3, 0, -0.4] });
  return b.parts;
}

// ─── Starlink ────────────────────────────────────────────────
/** The flat-packed body: antenna tiles face Earth, hardware is on top. */
function starlinkBody(b, [x, y, z], tiles) {
  b.box([x, y, z], 'metal', [0.52, 0.53, 0.55]);
  const width = z / tiles;
  for (let i = 0; i < tiles; i++) {
    const at = [x * 0.03, -y / 2 - 0.02, -z / 2 + width * (i + 0.5)];
    b.box([x * 0.62, 0.05, width * 0.9], 'paint', [0.6, 0.6, 0.6], { at });
    b.box([x * 0.58, 0.012, width * 0.82], 'paint', DARK, { at: [at[0], at[1] - 0.03, at[2]] });
  }
  for (const [px, pz, sx, sz] of [[-0.33, -0.25, 0.2, 0.3], [-0.3, 0.22, 0.24, 0.34], [0.02, -0.1, 0.25, 0.22], [0.28, 0.2, 0.2, 0.3], [0.25, -0.28, 0.14, 0.2], [0, 0.32, 0.16, 0.14]]) {
    b.box([x * sx, 0.12, z * sz], 'metal', [0.35, 0.36, 0.38], { at: [x * px, y / 2 + 0.05, z * pz] });
  }
  for (let i = 0; i < 5; i++) b.box([x * 0.96, 0.02, 0.025], 'metal', SILVER, { at: [0, y / 2 + 0.01, -z / 2 + (z * (i + 0.5)) / 5] });
  // Laser terminals and the ion thruster
  for (const [px, pz] of [[0.44, 0.4], [0.44, -0.4], [-0.44, 0.4]]) {
    b.tube(0.11, 0.2, 'paint', DARK, { axis: 'y', at: [x * px, y / 2 + 0.14, z * pz], sides: 24 });
    b.add(new THREE.SphereGeometry(0.1, 20, 12), 'mirror', [0.12, 0.13, 0.18], { at: [x * px, y / 2 + 0.26, z * pz] });
  }
  b.tube(0.09, 0.16, 'metal', DARK, { at: [-x / 2 - 0.06, 0, 0], endRadius: 0.06, sides: 20 });
}

function buildStarlinkV2Mini() {
  const b = new Builder();
  starlinkBody(b, [4.1, 0.24, 2.7], 4);
  for (const sign of [1, -1]) {
    const hinge = sign > 0 ? 0 : 1;
    b.rod([-0.9, 0.3, sign * 1.3], [0, 0.3, sign * 2.2], 0.045, 'metal', SILVER, { hinge });
    b.rod([0.9, 0.3, sign * 1.3], [0, 0.3, sign * 2.2], 0.045, 'metal', SILVER, { hinge });
    b.wing({ along: 'z', from: sign * 2.2, to: sign * 15, width: 4.1, panels: 14, hinge, height: 0.3, back: [0.5, 0.5, 0.5], thickness: 0.02 });
  }
  return b.parts;
}

function buildStarlinkV1() {
  const b = new Builder();
  starlinkBody(b, [2.8, 0.2, 1.4], 4);
  b.rod([-0.4, 0.2, 0.7], [0, 0.2, 1.3], 0.035, 'metal', SILVER, { hinge: 0 }).rod([0.4, 0.2, 0.7], [0, 0.2, 1.3], 0.035, 'metal', SILVER, { hinge: 0 });
  b.wing({ along: 'z', from: 1.3, to: 9.4, width: 2.8, panels: 12, hinge: 0, height: 0.2, back: [0.5, 0.5, 0.5], thickness: 0.02 });
  return b.parts;
}

// ─── Typical satellites ──────────────────────────────────────
/** A navigation satellite: box, two wings, and a bed of L-band helices below. */
function buildNavigation() {
  const b = new Builder();
  b.box([2.0, 2.2, 1.8], 'foil', SILVER);
  b.box([1.7, 1.9, 1.84], 'paint', WHITE);
  for (const x of [-1, 1]) for (const y of [-1, 1]) b.box([0.1, 2.24, 0.1], 'metal', GREY, { at: [x * 0.98, 0, y * 0.88] });
  b.box([2.2, 0.08, 2.0], 'foil', GOLD, { at: [0, -1.14, 0] });
  const ring = (count, radius) => Array.from({ length: count }, (_, i) => [Math.cos((i / count) * 2 * Math.PI) * radius, Math.sin((i / count) * 2 * Math.PI) * radius]);
  for (const [x, z] of [...ring(4, 0.26), ...ring(8, 0.72)]) {
    b.tube(0.11, 0.72, 'paint', [0.75, 0.74, 0.7], { axis: 'y', endRadius: 0.13, at: [x, -1.53, z], sides: 18 });
    b.tube(0.15, 0.04, 'metal', SILVER, { axis: 'y', at: [x, -1.2, z], sides: 20 });
  }
  b.dish(0.42, { at: [1.25, -1.0, 0], turn: [Math.PI, 0, 0.25] });
  b.tube(0.28, 0.35, 'metal', DARK, { axis: 'y', endRadius: 0.14, at: [0, 1.28, 0], sides: 28 });
  for (const [x, z] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6]]) b.tube(0.11, 0.3, 'paint', DARK, { axis: 'y', at: [x, 1.24, z], turn: [z * 0.4, 0, -x * 0.4], sides: 18 });
  for (const sign of [1, -1]) {
    const hinge = sign > 0 ? 0 : 1;
    b.rod([-0.6, 0, sign * 2.0], [0, 0, sign * 0.95], 0.04, 'metal', SILVER, { hinge }).rod([0.6, 0, sign * 2.0], [0, 0, sign * 0.95], 0.04, 'metal', SILVER, { hinge });
    b.wing({ along: 'z', from: sign * 2.0, to: sign * 8.2, width: 2.1, panels: 3, hinge });
  }
  return b.parts;
}

/** A small internet satellite of the OneWeb kind. */
function buildSmallComms() {
  const b = new Builder();
  b.box([1.0, 1.1, 0.95], 'foil', [0.75, 0.75, 0.78]);
  b.box([0.96, 0.9, 0.99], 'paint', [0.7, 0.7, 0.69]);
  b.box([1.25, 0.06, 1.15], 'metal', SILVER, { at: [0, -0.58, 0] });
  for (let i = 0; i < 16; i++) b.box([1.0, 0.09, 0.045], 'paint', i % 2 ? DARK : [0.6, 0.6, 0.6], { at: [0, -0.65, -0.5 + i * 0.066] });
  for (const z of [0.46, -0.46]) b.tube(0.13, 0.18, 'metal', SILVER, { axis: 'y', at: [0.66, -0.5, z], sides: 24 }).add(new THREE.SphereGeometry(0.13, 24, 14), 'paint', WHITE, { at: [0.66, -0.62, z] });
  b.tube(0.1, 0.14, 'metal', DARK, { at: [-0.57, 0.1, 0], endRadius: 0.07, sides: 20 });
  for (const z of [0.25, -0.25]) b.tube(0.06, 0.18, 'paint', DARK, { axis: 'y', at: [0.2, 0.64, z], turn: [z, 0, 0], sides: 16 });
  for (const sign of [1, -1]) {
    const hinge = sign > 0 ? 0 : 1;
    b.rod([0, 0.35, sign * 0.48], [0, 0.35, sign * 1.15], 0.03, 'metal', SILVER, { hinge });
    b.wing({ along: 'z', from: sign * 1.15, to: sign * 3.0, width: 1.15, panels: 2, hinge, height: 0.35 });
  }
  return b.parts;
}

/** An Earth-imaging satellite: a telescope looking down out of a foil-wrapped body. */
function buildImager() {
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 6), 'foil', GOLD, { at: [0, 0.55, 0] });
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + Math.PI / 6;
    if (i % 2) b.box([0.6, 0.9, 0.03], 'paint', i % 4 === 1 ? WHITE : SILVER, { at: [Math.sin(angle) * 0.75, 0.6, Math.cos(angle) * 0.75], turn: [0, angle, 0] });
  }
  b.tube(0.62, 1.5, 'foil', DARK, { axis: 'y', at: [0, -0.95, 0], endRadius: 0.62 });
  b.tube(0.66, 0.08, 'metal', SILVER, { axis: 'y', at: [0, -1.68, 0] });
  b.tube(0.52, 0.02, 'mirror', [0.03, 0.035, 0.05], { axis: 'y', at: [0, -1.73, 0] });
  b.box([0.03, 0.2, 1.05], 'metal', DARK, { at: [0, -1.72, 0] }).box([1.05, 0.2, 0.03], 'metal', DARK, { at: [0, -1.72, 0] });
  b.tube(0.88, 0.06, 'metal', GREY, { axis: 'y', at: [0, -0.2, 0], sides: 6 }).tube(0.88, 0.06, 'metal', GREY, { axis: 'y', at: [0, 1.32, 0], sides: 6 });
  for (const [x, z] of [[0.35, 0.3], [-0.35, 0.3], [0, -0.42]]) b.tube(0.1, 0.35, 'paint', DARK, { axis: 'y', at: [x, 1.5, z], turn: [z * 0.9, 0, -x * 0.9], endRadius: 0.14, sides: 20 });
  b.rod([0.7, -0.2, 0], [1.05, -0.7, 0], 0.03, 'metal', SILVER).dish(0.24, { at: [1.05, -0.7, 0], turn: [Math.PI, 0, 0.35] });
  b.rod([-0.6, 1.3, 0], [-0.75, 1.9, 0], 0.015, 'metal', SILVER);
  for (const sign of [1, -1]) {
    const hinge = sign > 0 ? 0 : 1;
    b.rod([0, 0.7, sign * 0.7], [0, 0.7, sign * 1.15], 0.04, 'metal', SILVER, { hinge });
    b.wing({ along: 'z', from: sign * 1.15, to: sign * 4.0, width: 1.5, panels: 3, hinge, height: 0.7 });
  }
  return b.parts;
}

// ─── Orion ───────────────────────────────────────────────────
/** Nose along +Y here: it coasts with its tail, and the wings' cells, to the Sun. */
function buildOrion() {
  const b = new Builder();
  const up = (from, to, y0, y1, surface, colour, sides = 64) =>
    b.tube(from, y1 - y0, surface, colour, { axis: 'y', endRadius: to, at: [0, (y0 + y1) / 2, 0], sides });
  const TILE = [0.5, 0.51, 0.53];
  // Crew module: heat shield, silvered tiles in rows, docking ring
  up(2.3, 2.51, -0.3, 0, 'paint', [0.17, 0.11, 0.07]);
  const rows = 6;
  for (let i = 0; i < rows; i++) {
    const radius = t => 2.51 - 1.62 * t;
    up(radius(i / rows), radius((i + 1) / rows - 0.006), (i / rows) * 2.75, ((i + 0.98) / rows) * 2.75, 'metal', TILE.map(v => v * (i % 2 ? 0.94 : 1)));
  }
  up(0.88, 0.72, 2.75, 3.15, 'metal', [0.62, 0.63, 0.65]);
  up(0.6, 0.6, 3.15, 3.42, 'metal', DARK);
  b.add(new THREE.TorusGeometry(0.6, 0.06, 12, 48).rotateX(Math.PI / 2), 'metal', SILVER, { at: [0, 3.42, 0] });
  const onCone = (y, angle, size, surface, colour) => {
    const radius = 2.51 - (1.62 * y) / 2.75;
    const lean = Math.atan(1.62 / 2.75);
    b.add(new THREE.BoxGeometry(...size).rotateX(-lean), surface, colour, { at: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], turn: [0, angle, 0] });
  };
  for (const angle of [-0.42, 0.42]) onCone(1.75, angle, [0.42, 0.34, 0.05], 'mirror', [0.03, 0.035, 0.05]);
  for (const angle of [-0.95, 0.95]) onCone(1.35, angle, [0.3, 0.42, 0.05], 'mirror', [0.03, 0.035, 0.05]);
  onCone(0.95, Math.PI / 2 + 0.6, [1.0, 1.15, 0.05], 'metal', TILE.map(v => v * 0.8));
  for (let i = 0; i < 4; i++) onCone(0.45, i * 1.571 + 0.5, [0.5, 0.3, 0.06], 'paint', DARK);
  // Adapter and European Service Module
  up(2.55, 2.55, -1.15, -0.32, 'paint', WHITE);
  for (let i = 0; i < 24; i++) b.box([0.03, 0.8, 0.03], 'metal', GREY, { at: [Math.sin(i * 0.2618) * 2.56, -0.73, Math.cos(i * 0.2618) * 2.56] });
  up(2.05, 2.05, -4.1, -1.15, 'foil', [0.74, 0.74, 0.76]);
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.7854;
    b.box([1.35, 1.7, 0.05], 'paint', [0.78, 0.79, 0.8], { at: [Math.sin(angle) * 2.06, -2.15, Math.cos(angle) * 2.06], turn: [0, angle, 0] });
    b.box([0.4, 0.32, 0.3], i % 2 ? 'foil' : 'metal', i % 2 ? GOLD : GREY, { at: [Math.sin(angle + 0.39) * 2.08, -3.75, Math.cos(angle + 0.39) * 2.08], turn: [0, angle + 0.39, 0] });
  }
  up(1.6, 1.9, -4.35, -4.1, 'foil', GOLD);
  up(0.88, 0.32, -5.9, -4.35, 'metal', [0.2, 0.2, 0.21]);
  for (let i = 0; i < 8; i++) up(0.1, 0.05, -4.75, -4.35, 'metal', DARK, 14) && b.parts.slice(-1).forEach(part => {
    const [x, z] = [Math.sin(i * 0.7854 + 0.2) * 1.35, Math.cos(i * 0.7854 + 0.2) * 1.35];
    for (let k = 0; k < part.positions.length; k += 3) { part.positions[k] += x; part.positions[k + 2] += z; }
  });
  // Four wings in an X, 19 m from tip to tip, cells towards the tail
  const wings = new Builder();
  wings.rod([2.0, 0, 0], [2.9, 0, 0], 0.07, 'metal', SILVER);
  wings.wing({ along: 'x', from: 2.9, to: 9.5, width: 2.0, panels: 3 });
  for (let i = 0; i < 4; i++) {
    const place = new THREE.Matrix4().makeRotationY(Math.PI / 4 + (i * Math.PI) / 2)
      .multiply(new THREE.Matrix4().makeTranslation(0, -3.3, 0))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI));
    for (const part of wings.parts) {
      const [positions, normals] = [part.positions.slice(), part.normals.slice()];
      const v = new THREE.Vector3();
      for (let k = 0; k < positions.length; k += 3) {
        v.fromArray(positions, k).applyMatrix4(place).toArray(positions, k);
        v.fromArray(normals, k).transformDirection(place).toArray(normals, k);
      }
      b.parts.push({ ...part, hinge: -1, positions, normals });
    }
  }
  return b.parts;
}

const pair = [{ id: 'starboard', axis: 'z' }, { id: 'port', axis: 'z' }];
const flat = hinge => ({ ...hinge, litNormal: [0, 1, 0] });

export const HANDMADE_MODELS = {
  tiangong: {
    onGlobe: true,
    build: buildTiangong,
    detailTriangles: 70_000,
    hinges: [
      { id: 'wentian', axis: 'z', pivot: [HUB_X - 1.2, 0, 0] },
      { id: 'wentian-ahead', axis: 'x', parent: 'wentian' },
      { id: 'wentian-astern', axis: 'x', parent: 'wentian' },
      { id: 'mengtian', axis: 'z', pivot: [HUB_X - 1.2, 0, 0] },
      { id: 'mengtian-ahead', axis: 'x', parent: 'mengtian' },
      { id: 'mengtian-astern', axis: 'x', parent: 'mengtian' },
      { id: 'tianhe', axis: 'z' },
      { id: 'tianzhou', axis: 'z' },
    ].map(flat),
  },
  starlink: { build: buildStarlinkV2Mini, hinges: pair.map(flat) },
  'starlink-v1': { build: buildStarlinkV1, hinges: [flat({ id: 'array', axis: 'z' })] },
  navigation: { build: buildNavigation, hinges: pair.map(flat) },
  smallcomms: { build: buildSmallComms, hinges: pair.map(flat) },
  imager: { build: buildImager, hinges: pair.map(flat) },
  orion: { build: buildOrion },
};
