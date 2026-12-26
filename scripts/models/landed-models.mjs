/**
 * Rovers and landers without a public 3D model, built from the published sizes
 * in solar/landed-facts.json ("look") and from photos. +X is the front, +Y up
 * and +Z the right-hand side; y = 0 is the ground, in metres.
 *
 * What no source gives a size for was measured in the photos against a size that
 * is known, so it is close, not exact. The app calls these simplified models.
 *
 *   Lunokhod  museum model, commons.wikimedia.org/wiki/File:Soviet_moonrover.JPG
 *   Luna      museum model of Luna 16, commons.wikimedia.org/wiki/File:Luna_16.jpg
 *   Chang'e   Chang'e 3 seen by Yutu, planetary.org/space-images/change-3-lander-from-the-southeast
 *             and /yutu-image-of-change-3-day-3 (Chinese Academy of Sciences)
 *   Surveyor  Surveyor 3 with an astronaut of Apollo 12, commons.wikimedia.org/wiki/File:Apollo12ConradSurveyor.jpg
 *   Yutu      on the Moon in 2013, commons.wikimedia.org/wiki/File:Yutu_rover.jpg
 *   Zhurong   on Mars in 2021, commons.wikimedia.org/wiki/File:Zhurong-with-lander-selfie-flat.jpg
 */

import * as THREE from 'three';
import { buildLunarRover } from './lunar-rover.mjs';
import { Builder, CELLS, DARK, GOLD, GREY, SILVER, WHITE } from './builder.mjs';

const CREAM = [0.72, 0.66, 0.4];
const TUB = [0.5, 0.51, 0.5];
const SAND = [0.5, 0.42, 0.2];
const AMBER = [0.68, 0.3, 0.04]; // foil as in Yutu's photos of its lander
const FLAG_RED = [0.7, 0.02, 0.02];
const BLACK_CELLS = [0.012, 0.011, 0.014];
const SIDES = [-1, 1];

const around = (count, start = 0) => Array.from({ length: count }, (_, i) => start + (i * 2 * Math.PI) / count);
const onCircle = ([x, y, z], radius, angle) => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];

/** Open wheel: two hoops, a mesh between them, cleats and wire spokes. Its axle is along Z. */
function meshWheel(b, { at, radius, width, spokes, cleats, colour = SILVER, hub = CREAM }) {
  const [x, y, z] = at;
  for (const side of SIDES) b.add(new THREE.TorusGeometry(radius - 0.012, 0.011, 6, 36), 'metal', colour, { at: [x, y, z + (side * width) / 2] });
  b.add(new THREE.CylinderGeometry(radius - 0.02, radius - 0.02, width * 0.94, 36, 1, true).rotateX(Math.PI / 2), 'metal', GREY, { at });
  for (const angle of around(cleats)) {
    b.box([0.022, 0.008, width * 1.04], 'metal', colour, { at: onCircle(at, radius - 0.004, angle), turn: [0, 0, angle + Math.PI / 2] });
  }
  for (const side of SIDES) {
    const face = [x, y, z + (side * width) / 2];
    for (const angle of around(spokes)) b.rod(onCircle(face, radius * 0.16, angle + 0.25), onCircle(face, radius - 0.015, angle), 0.0035, 'metal', colour, { sides: 4 });
  }
  b.tube(radius * 0.2, width * 1.15, 'paint', hub, { axis: 'z', at, sides: 18 });
}

/** Thin metal tubes from one point to several others. */
const struts = (b, from, ends, radius, colour = SILVER) => ends.forEach(end => b.rod(from, end, radius, 'metal', colour));

// ─── Lunokhod ────────────────────────────────────────────────
const LUNOKHOD = { wheelbase: 1.7, track: 1.6, wheel: 0.255, wheelWidth: 0.2, rim: 1.06, rimHeight: 1.05, lidAngle: 24 };

function lunokhodBody(b) {
  const { rim, rimHeight } = LUNOKHOD;
  const upright = { turn: [0, 0, Math.PI / 2] }; // lathes turn about X, the tub about Y
  b.lathe([[0.4, 0.02], [0.4, 0.6], [0.52, 0.64], [0.55, 0.72], [0.95, 0.84], [0.98, 0.86], [1, rim - 0.04]], 'metal', TUB, upright);
  b.lathe([[1, rim - 0.04], [rimHeight - 0.01, rim], [rimHeight + 0.015, rim], [rimHeight + 0.03, rim * 0.9], [rimHeight + 0.1, rim * 0.45], [rimHeight + 0.12, 0.01]], 'paint', WHITE, upright);
  for (const angle of around(20, 0.1)) {
    b.box([0.12, 0.05, 0.012], 'metal', GREY, { at: [Math.cos(angle) * 0.93, 0.975, Math.sin(angle) * 0.93], turn: [0, -angle, 0] });
  }
  b.box([1.75, 0.09, 0.8], 'metal', GREY, { at: [0, 0.38, 0] });
}

function lunokhodWheels(b) {
  const { wheelbase, track, wheel, wheelWidth } = LUNOKHOD;
  for (const side of SIDES) {
    for (let i = 0; i < 4; i++) {
      const at = [(i / 3 - 0.5) * wheelbase, wheel, (side * track) / 2];
      meshWheel(b, { at, radius: wheel, width: wheelWidth, spokes: 16, cleats: 24 });
      const inner = at[2] - side * 0.2;
      b.tube(0.07, 0.24, 'paint', CREAM, { axis: 'z', at: [at[0], wheel, at[2] - side * 0.14], endRadius: 0.05, sides: 16 });
      struts(b, [at[0], wheel, inner], [[at[0] - 0.22, 0.4, side * 0.42], [at[0] + 0.04, 0.42, side * 0.42]], 0.022, GREY);
    }
  }
}

/** Its inside is covered with solar cells; hinged at the back. */
function lunokhodLid(b) {
  const { rim, rimHeight, lidAngle } = LUNOKHOD;
  const tilt = THREE.MathUtils.degToRad(lidAngle);
  const middle = [-rim - Math.cos(tilt) * rim, rimHeight + 0.05 + Math.sin(tilt) * rim, 0];
  const turn = [0, 0, -tilt];
  b.add(new THREE.CylinderGeometry(rim, rim * 0.98, 0.05, 56), 'paint', WHITE, { at: middle, turn });
  const face = new THREE.Vector3(0, 0.032, 0).applyEuler(new THREE.Euler(...turn)).add(new THREE.Vector3(...middle)).toArray();
  b.add(new THREE.CylinderGeometry(rim * 0.965, rim * 0.965, 0.014, 56), 'cells', CELLS, { at: face, turn });
  b.add(new THREE.TorusGeometry(rim, 0.016, 6, 56).rotateX(Math.PI / 2), 'metal', SILVER, { at: middle, turn });
  for (const side of SIDES) b.rod([-0.95, 0.72, side * 0.3], [middle[0] + 0.35, middle[1] - 0.2, side * 0.3], 0.016, 'metal', SILVER);
}

function lunokhodEyes(b, hasThirdCamera) {
  const camera = (at, radius) => {
    b.tube(radius, 0.2, 'metal', SILVER, { at, sides: 24 });
    b.tube(radius * 0.72, 0.012, 'mirror', [0.02, 0.02, 0.03], { at: [at[0] + 0.105, at[1], at[2]], sides: 24 });
  };
  for (const side of SIDES) camera([0.92, 0.78, side * 0.2], 0.075);
  // Panorama cameras look sideways
  for (const side of SIDES) {
    b.tube(0.06, 0.24, 'metal', SILVER, { axis: 'z', at: [0.25, 0.8, side * 0.9], sides: 20 });
    b.tube(0.05, 0.26, 'paint', DARK, { axis: 'y', at: [0.25, 0.72, side * 1.02], sides: 20 });
  }
  if (!hasThirdCamera) return;
  struts(b, [1.02, 1.42, 0.02], [[0.95, 1.06, -0.14], [0.95, 1.06, 0.16], [0.7, 1.08, 0]], 0.012);
  camera([1.04, 1.46, 0.02], 0.065);
}

function lunokhodAntennas(b) {
  // Pen-shaped spiral antenna on its turning mount, front left
  const foot = [1.12, 1.06, -0.5];
  struts(b, foot, [[0.85, 0.75, -0.3], [0.7, 0.98, -0.62], [0.95, 0.72, -0.05]], 0.018);
  b.tube(0.09, 0.22, 'paint', CREAM, { axis: 'y', at: [1.12, 1.17, -0.5], sides: 20 });
  b.tube(0.12, 0.1, 'paint', SAND, { axis: 'z', at: [1.12, 1.33, -0.5], sides: 24 });
  b.rod([1.12, 1.36, -0.5], [1.2, 1.74, -0.5], 0.05, 'paint', SAND, { sides: 18 });
  b.rod([1.2, 1.74, -0.5], [1.23, 1.89, -0.5], 0.045, 'paint', DARK, { sides: 18 });
  for (let i = 0; i < 9; i++) {
    const share = i / 9;
    b.add(new THREE.TorusGeometry(0.052, 0.005, 5, 18).rotateX(Math.PI / 2), 'metal', SILVER, { at: [1.12 + share * 0.08, 1.38 + share * 0.36, -0.5], turn: [0, 0, -0.21] });
  }
  // Cone antenna in black and white stripes
  b.rod([0.72, 1.04, -0.66], [0.8, 1.4, -0.68], 0.009, 'metal', SILVER);
  for (let i = 0; i < 6; i++) {
    b.tube(0.055 - i * 0.008, 0.05, 'paint', i % 2 ? DARK : WHITE, { axis: 'y', endRadius: 0.047 - i * 0.008, at: [0.8, 1.42 + i * 0.05, -0.68], sides: 18 });
  }
  for (const [from, to] of [[[-0.6, 0.9, 0.62], [-1.5, 0.72, 1.02]], [[-0.6, 0.9, -0.62], [-1.5, 0.72, -1.02]], [[0.6, 0.85, 0.62], [0.95, 0.42, 1.04]]]) {
    b.rod(from, to, 0.01, 'metal', SILVER);
  }
}

function buildLunokhod({ isSecond }) {
  const b = new Builder();
  lunokhodBody(b);
  lunokhodWheels(b);
  lunokhodLid(b);
  lunokhodEyes(b, isSecond);
  lunokhodAntennas(b);
  // French mirrors that still return laser light
  b.box([0.09, 0.2, 0.46], 'paint', WHITE, { at: [1.02, 0.62, 0.36] });
  b.box([0.012, 0.17, 0.42], 'mirror', [0.35, 0.37, 0.42], { at: [1.07, 0.62, 0.36] });
  // Heater at the back, and the small wheel that measured the way
  b.tube(0.17, 0.34, 'paint', DARK, { axis: 'y', at: [-0.92, 0.72, 0.12], sides: 28 });
  struts(b, [-1.28, 0.13, 0.3], [[-0.86, 0.4, 0.22], [-0.86, 0.4, 0.38]], 0.012);
  meshWheel(b, { at: [-1.28, 0.13, 0.3], radius: 0.13, width: 0.04, spokes: 8, cleats: 12 });
  if (isSecond) {
    b.rod([0.9, 0.95, 0.5], [3.2, 1.12, 0.9], 0.012, 'metal', SILVER); // magnetometer boom, 2.5 m
    b.box([0.1, 0.08, 0.08], 'paint', WHITE, { at: [3.22, 1.12, 0.9] });
  }
  return b.parts;
}

// ─── Luna landers ────────────────────────────────────────────
const LUNA = { tank: 0.44, square: 0.6, tankHeight: 0.98, legSpan: 5 };

function lunaTanks(b) {
  const { tank, square, tankHeight } = LUNA;
  for (const x of SIDES) {
    for (const z of SIDES) {
      const at = [x * square, tankHeight, z * square];
      b.add(new THREE.SphereGeometry(tank, 36, 24), 'paint', CREAM, { at });
      b.add(new THREE.TorusGeometry(tank + 0.004, 0.012, 6, 40).rotateY((x * z * Math.PI) / 4), 'paint', CREAM, { at });
    }
    b.tube(tank * 0.86, square * 2, 'paint', CREAM, { axis: 'z', at: [x * square, tankHeight, 0] });
    b.tube(tank * 0.86, square * 2, 'paint', CREAM, { axis: 'x', at: [0, tankHeight, x * square] });
    b.box([0.34, 0.18, 0.08], 'paint', GREY, { at: [0, tankHeight + 0.1, x * (square + tank * 0.86)] });
  }
  b.tube(0.3, 0.34, 'metal', GREY, { axis: 'y', endRadius: 0.14, at: [0, 0.5, 0] });
  b.tube(0.12, 0.5, 'metal', SILVER, { axis: 'z', at: [square + 0.35, 0.62, 0] });
}

function lunaLegs(b) {
  const { square, tankHeight, legSpan, tank } = LUNA;
  for (const angle of around(4, Math.PI / 4)) {
    const at = (reach, y, aside = 0) => [Math.cos(angle) * reach - Math.sin(angle) * aside, y, Math.sin(angle) * reach + Math.cos(angle) * aside];
    const foot = at(legSpan / 2 - 0.2, 0.09);
    const body = square * Math.SQRT2;
    b.rod(at(body + tank * 0.8, tankHeight + 0.2), foot, 0.035, 'metal', SILVER, { sides: 14 });
    for (const side of SIDES) b.rod(at(body + 0.15, 0.55, side * 0.34), foot, 0.022, 'metal', SILVER, { sides: 10 });
    b.lathe([[0, 0.05], [0, 0.17], [0.03, 0.2], [0.07, 0.2], [0.1, 0.16], [0.08, 0.05]], 'metal', SILVER, { at: [foot[0], 0, foot[2]], turn: [0, 0, Math.PI / 2], sides: 32 });
  }
}

/** The part of Luna 16, 20 and 24 that stayed behind when the soil flew home. */
function buildLunaSampler() {
  const b = new Builder();
  lunaTanks(b);
  lunaLegs(b);
  // Lying container with bolted lids: the electronics that went on working
  b.tube(0.31, 1.4, 'paint', CREAM, { axis: 'z', at: [0, 1.72, 0] });
  for (const side of SIDES) {
    b.tube(0.37, 0.05, 'paint', CREAM, { axis: 'z', at: [0, 1.72, side * 0.72] });
    b.tube(0.35, 0.04, 'paint', CREAM, { axis: 'z', at: [0, 1.72, side * 0.765] });
    for (const angle of around(22)) b.tube(0.013, 0.03, 'paint', DARK, { axis: 'z', at: onCircle([0, 1.72, side * 0.75], 0.36, angle), sides: 6 });
    for (const x of SIDES) b.rod([x * 0.2, 1.5, side * 0.45], [x * 0.5, 1.3, side * 0.5], 0.03, 'metal', SILVER);
  }
  // Drill arm, down on the ground
  for (const side of SIDES) b.rod([0.98, 1.36, side * 0.12], [2.02, 0.42, side * 0.08], 0.022, 'metal', SILVER, { sides: 10 });
  b.rod([1.98, 0.5, 0.05], [2.18, 0.02, 0.05], 0.1, 'metal', GREY, { sides: 24 });
  return b.parts;
}

/** Luna 17 and 21: the same landing stage with a flat top and ramps for a rover. */
function buildLunaRamps() {
  const b = new Builder();
  lunaTanks(b);
  lunaLegs(b);
  for (const side of SIDES) {
    b.box([2.5, 0.05, 0.3], 'metal', GREY, { at: [0, 1.5, side * 0.8] });
    for (const end of SIDES) {
      const [top, bottom] = [[end * 1.25, 1.5], [end * 3.15, 0.04]];
      const [run, drop] = [bottom[0] - top[0], bottom[1] - top[1]];
      const turn = [0, 0, Math.atan2(drop, run)];
      const at = [(top[0] + bottom[0]) / 2, (top[1] + bottom[1]) / 2, side * 0.8];
      b.box([Math.hypot(run, drop), 0.03, 0.3], 'metal', GREY, { at, turn });
      for (const edge of SIDES) b.rod([...top, side * 0.8 + edge * 0.16], [...bottom, side * 0.8 + edge * 0.16], 0.018, 'metal', SILVER);
    }
  }
  for (const x of [-1, 0, 1]) b.rod([x, 1.47, -0.9], [x, 1.47, 0.9], 0.025, 'metal', SILVER);
  return b.parts;
}

// ─── Surveyor ────────────────────────────────────────────────
/** A frame of thin tubes on three legs; solar panel and flat antenna on a mast, tilted apart. */
function buildSurveyor() {
  const b = new Builder();
  const [frame, reach, legSpan] = [0.95, 0.78, 4.3];
  const corner = (angle, radius, y) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  const legs = around(3, Math.PI / 6);
  legs.forEach((angle, k) => {
    const next = legs[(k + 1) % 3];
    const tube = (from, to, radius = 0.022) => b.rod(from, to, radius, 'paint', WHITE, { sides: 10 });
    for (const y of [frame - 0.35, frame + 0.12]) tube(corner(angle, reach, y), corner(next, reach, y));
    tube(corner(angle, reach, frame - 0.35), corner(angle, reach, frame + 0.12));
    tube(corner(angle, reach, frame + 0.12), corner(next, reach, frame - 0.35));
    tube(corner(angle, reach, frame + 0.12), [0, 1.62, 0]);
    // Leg with its shock absorber and a crushable foot
    const foot = corner(angle, legSpan / 2 - 0.15, 0.16);
    for (const side of SIDES) tube(corner(angle + side * 0.42, reach * 0.86, frame - 0.33), foot, 0.028);
    b.rod(corner(angle, reach, frame + 0.1), corner(angle, legSpan / 2 - 0.42, 0.34), 0.03, 'metal', SILVER, { sides: 14 });
    b.tube(0.15, 0.12, 'metal', SILVER, { axis: 'y', endRadius: 0.13, at: [foot[0], 0.1, foot[2]], sides: 28 });
    b.tube(0.155, 0.04, 'metal', GREY, { axis: 'y', at: [foot[0], 0.03, foot[2]], sides: 28 });
    // Steering engine and its round tanks
    b.tube(0.05, 0.16, 'metal', SILVER, { axis: 'y', endRadius: 0.03, at: corner(angle, reach + 0.1, frame - 0.42), sides: 18 });
    for (const side of SIDES) b.add(new THREE.SphereGeometry(0.13, 24, 16), 'metal', SILVER, { at: corner(angle + side * 0.32, reach * 0.78, frame - 0.2) });
  });
  // Two warm boxes with the electronics, their lids mirror the sky
  for (const [angle, size] of [[legs[0] + Math.PI / 3, [0.62, 0.42, 0.34]], [legs[1] + Math.PI / 3, [0.5, 0.42, 0.32]]]) {
    const turn = [0, -angle + Math.PI / 2, 0];
    b.box(size, 'paint', WHITE, { at: corner(angle, 0.62, frame), turn });
    b.box([size[0] * 0.98, 0.02, size[2] * 0.96], 'mirror', [0.5, 0.52, 0.55], { at: corner(angle, 0.62, frame + 0.22), turn });
  }
  b.rod([0, frame - 0.1, 0], [0, 2.62, 0], 0.045, 'paint', WHITE, { sides: 16 });
  // 0.855 square metres of solar cells, and the flat antenna beside them
  const panel = { size: [0.77, 1.11], at: [0.34, 2.74, 0.06], turn: [0, 0, -0.5] };
  b.box([panel.size[0], 0.03, panel.size[1]], 'metal', SILVER, { at: panel.at, turn: panel.turn });
  b.box([panel.size[0] * 0.97, 0.01, panel.size[1] * 0.97], 'cells', CELLS, { at: [panel.at[0] + 0.01, panel.at[1] + 0.018, panel.at[2]], turn: panel.turn });
  b.box([0.96, 0.05, 0.96], 'paint', WHITE, { at: [-0.42, 2.56, -0.06], turn: [0, 0, 0.95] });
  b.rod([-0.36, 2.5, 0], [0.36, 2.66, 0], 0.03, 'metal', SILVER, { sides: 12 });
  // The camera looks up into a mirror that turns
  b.rod(corner(legs[2] + 1.1, 0.72, frame + 0.05), corner(legs[2] + 1.1, 0.86, 1.42), 0.09, 'paint', WHITE, { sides: 26 });
  b.rod(corner(legs[2] + 1.1, 0.86, 1.42), corner(legs[2] + 1.1, 0.9, 1.6), 0.115, 'paint', WHITE, { sides: 26 });
  b.box([0.02, 0.1, 0.14], 'mirror', [0.02, 0.02, 0.03], { at: corner(legs[2] + 1.1, 1.01, 1.52), turn: [0, -(legs[2] + 1.1), 0] });
  // Arms with the cone antennas, and the folding arm with its scoop
  for (const angle of [legs[0], legs[1] + 0.4]) {
    b.rod(corner(angle, reach, frame + 0.12), corner(angle, 1.75, 1.42), 0.014, 'metal', SILVER);
    b.tube(0.09, 0.13, 'paint', WHITE, { axis: 'y', endRadius: 0.03, at: corner(angle, 1.78, 1.47), sides: 20 });
  }
  const arm = legs[2] - 0.5;
  for (const side of SIDES) b.rod(corner(arm + side * 0.08, reach, frame - 0.12), corner(arm, 1.75, 0.34), 0.012, 'metal', SILVER);
  b.box([0.14, 0.06, 0.06], 'metal', GREY, { at: corner(arm, 1.8, 0.3), turn: [0, -arm, -0.4] });
  return b.parts;
}

// ─── Chang'e 3 and 4 ─────────────────────────────────────────
const CHANGE = { legSpan: 4.76, bottom: 0.83, top: 2.1, halfWidth: 1.05 };

/** A flat plate with straight edges, lying in the XY plane; the outline runs counter-clockwise and has no dents. */
function plate(outline, thickness) {
  const corners = [];
  const face = (...points) => { for (let i = 2; i < points.length; i++) corners.push(points[0], points[i - 1], points[i]); };
  const layer = z => outline.map(([x, y]) => [x, y, z]);
  const [lower, upper] = [layer(0), layer(thickness)];
  face(...upper);
  face(...lower.toReversed());
  outline.forEach((_, i) => { const next = (i + 1) % outline.length; face(lower[i], lower[next], upper[next], upper[i]); });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A wing of solar cells hanging down beside the body: its upper corners are cut off. */
function hangingWing(b, side) {
  const outline = scale => [[-1.1, 0], [1.1, 0], [1.1, 0.35], [0.62, 1.15], [-0.62, 1.15], [-1.1, 0.35]].map(([x, y]) => [x * scale, 0.575 + (y - 0.575) * scale]);
  const facingOut = geometry => (side > 0 ? geometry : geometry.rotateY(Math.PI));
  const [at, turn] = [[0, 0.98, side * 1.72], [-side * 0.55, 0, 0]];
  const outward = new THREE.Vector3(0, 0, side * 0.03).applyEuler(new THREE.Euler(...turn));
  b.add(facingOut(plate(outline(1), 0.03)), 'foil', AMBER, { at, turn });
  b.add(facingOut(plate(outline(0.965), 0.008)), 'cells', BLACK_CELLS, { at: at.map((value, k) => value + outward.getComponent(k)), turn });
  for (const x of [-0.6, 0.6]) b.rod([x, 1.75, side * 1.02], [x, 1.7, side * 1.2], 0.025, 'metal', SILVER);
}

function changeLegs(b) {
  const { legSpan, bottom } = CHANGE;
  for (const angle of around(4, Math.PI / 4)) {
    const at = (reach, y, aside = 0) => [Math.cos(angle) * reach - Math.sin(angle) * aside, y, Math.sin(angle) * reach + Math.cos(angle) * aside];
    const foot = at(legSpan / 2 - 0.18, 0.1);
    b.rod(at(1.28, 1.55), at(1.85, 0.78), 0.07, 'foil', AMBER, { sides: 16 });
    b.rod(at(1.8, 0.85), foot, 0.05, 'metal', SILVER, { sides: 16 });
    for (const side of SIDES) b.rod(at(1.0, bottom + 0.04, side * 0.62), at(1.86, 0.62), 0.04, 'metal', SILVER, { sides: 12 });
    b.lathe([[0, 0.05], [0, 0.16], [0.03, 0.18], [0.07, 0.18], [0.09, 0.05]], 'foil', AMBER, { at: [foot[0], 0, foot[2]], turn: [0, 0, Math.PI / 2], sides: 32 });
  }
}

function buildChangeLander() {
  const b = new Builder();
  const { bottom, top, halfWidth } = CHANGE;
  const middle = (bottom + top) / 2;
  // An eight-sided box wrapped in gold foil; its deck is full of instruments
  b.add(new THREE.CylinderGeometry(halfWidth / Math.cos(Math.PI / 8), halfWidth / Math.cos(Math.PI / 8), top - bottom, 8, 1).rotateY(Math.PI / 8).toNonIndexed(), 'foil', AMBER, { at: [0, middle, 0] });
  b.add(new THREE.CylinderGeometry(1.02, 1.02, 0.03, 8, 1).rotateY(Math.PI / 8).toNonIndexed(), 'paint', DARK, { at: [0, top + 0.015, 0] });
  b.tube(0.38, 0.4, 'metal', GREY, { axis: 'y', endRadius: 0.16, at: [0, bottom - 0.16, 0] });
  for (const angle of around(4)) b.add(new THREE.SphereGeometry(0.32, 28, 18), 'foil', AMBER, { at: [Math.cos(angle) * 0.6, bottom + 0.02, Math.sin(angle) * 0.6] });
  changeLegs(b);
  for (const side of SIDES) {
    hangingWing(b, side);
    b.box([0.04, 0.5, 0.36], 'foil', SILVER, { at: [side * (halfWidth + 0.02), 1.62, 0] });
    b.tube(0.07, 0.26, 'metal', SILVER, { axis: 'z', at: [side * (halfWidth + 0.08), 1.52, 0], sides: 20 });
    b.box([0.04, 0.26, 0.34], 'foil', SILVER, { at: [side * (halfWidth + 0.02), 1.02, 0] });
    b.tube(0.05, 0.1, 'paint', DARK, { at: [side * (halfWidth + 0.06), 1.85, 0], sides: 20 });
  }
  // Radiator box with the flag
  b.box([0.5, 0.72, 0.78], 'paint', DARK, { at: [0.98, 1.72, -0.74], turn: [0, Math.PI / 4, 0] });
  b.box([0.012, 0.3, 0.42], 'paint', FLAG_RED, { at: [1.17, 1.86, -0.93], turn: [0, Math.PI / 4, 0] });
  // Rails on which the rover rolled down
  for (const side of SIDES) {
    b.rod([halfWidth, 1.02, side * 0.52], [2.72, 0.06, side * 0.52], 0.035, 'metal', SILVER, { sides: 8 });
    b.box([1.95, 0.03, 0.16], 'metal', GREY, { at: [1.9, 0.52, side * 0.52], turn: [0, 0, -0.523] });
  }
  // On the deck: dish, camera on its mast, and boxes in foil
  b.rod([0.3, top, -0.62], [0.3, top + 0.28, -0.62], 0.035, 'metal', SILVER, { sides: 14 });
  b.dish(0.24, { at: [0.3, top + 0.3, -0.62], turn: [-0.5, 0, -0.3] });
  b.rod([-0.12, top, 0.2], [-0.12, top + 0.5, 0.2], 0.026, 'metal', SILVER, { sides: 14 });
  b.box([0.16, 0.13, 0.22], 'paint', WHITE, { at: [-0.1, top + 0.56, 0.2] });
  b.tube(0.035, 0.06, 'mirror', [0.02, 0.02, 0.03], { at: [0, top + 0.56, 0.2], sides: 18 });
  for (const [x, z, size] of [[-0.55, -0.45, [0.4, 0.22, 0.3]], [0.5, 0.45, [0.34, 0.16, 0.4]], [-0.5, 0.6, [0.26, 0.3, 0.26]], [0.05, -0.2, [0.3, 0.14, 0.3]]]) {
    b.box(size, 'foil', size[1] > 0.2 ? AMBER : SILVER, { at: [x, top + size[1] / 2, z] });
  }
  for (const [x, z] of [[-0.85, 0.2], [0.75, 0.05]]) b.rod([x, top, z], [x, top + 0.36, z], 0.008, 'metal', SILVER);
  return b.parts;
}

// ─── Yutu ────────────────────────────────────────────────────
function rockerWheels(b, { wheels, radius, width, track, bodyHeight, bodySide }) {
  for (const side of SIDES) {
    const z = (side * track) / 2;
    for (const x of wheels) meshWheel(b, { at: [x, radius, z], radius, width, spokes: 6, cleats: 24, hub: SILVER });
    const [front, middle, rear] = wheels;
    const inner = z - side * (width / 2 + 0.05);
    const pivot = [0.05, bodyHeight, side * bodySide];
    const bogie = [(middle + rear) / 2, radius + 0.17, inner];
    for (const [from, to] of [[pivot, [front, radius + 0.14, inner]], [pivot, bogie], [bogie, [middle, radius + 0.1, inner]], [bogie, [rear, radius + 0.1, inner]]]) b.rod(from, to, 0.02, 'metal', SILVER, { sides: 10 });
    for (const x of wheels) b.rod([x, radius + 0.14, inner], [x, radius, inner], 0.024, 'metal', SILVER, { sides: 10 });
  }
}

function buildYutu() {
  const b = new Builder();
  const deck = 0.72;
  b.box([1.1, 0.3, 0.98], 'foil', SILVER, { at: [0, deck - 0.15, 0] });
  b.box([1.02, 0.02, 0.9], 'foil', SILVER, { at: [0, deck + 0.01, 0] });
  b.box([0.03, 0.24, 1], 'foil', SILVER, { at: [0.57, deck - 0.12, 0] });
  b.box([0.008, 0.14, 0.23], 'paint', FLAG_RED, { at: [0.59, deck - 0.1, -0.3] });
  rockerWheels(b, { wheels: [0.56, 0, -0.56], radius: 0.15, width: 0.15, track: 1, bodyHeight: 0.5, bodySide: 0.5 });
  for (const side of SIDES) {
    // Wings of solar cells, raised a little
    const turn = [-side * 0.1, 0, 0];
    const at = [-0.05, deck + 0.05, side * 1.06];
    b.box([0.86, 0.025, 1.02], 'metal', GOLD, { at, turn });
    b.box([0.82, 0.012, 0.98], 'cells', BLACK_CELLS, { at: [at[0], at[1] + 0.018, at[2]], turn });
    for (const x of [-0.3, 0.2]) b.rod([x, deck - 0.05, side * 0.48], [x, deck + 0.01, side * 0.57], 0.018, 'metal', SILVER);
    b.rod([0.42, deck, side * 0.46], [0.42, deck + 0.46, side * 0.5], 0.007, 'metal', GOLD);
    b.tube(0.03, 0.16, 'paint', WHITE, { axis: 'y', at: [0.36, deck + 0.24, side * 0.27], sides: 16 });
    b.rod([0.36, deck, side * 0.27], [0.36, deck + 0.18, side * 0.27], 0.012, 'metal', SILVER);
  }
  // Mast with the dish and the camera bar
  b.rod([0.4, deck, 0], [0.4, 1.4, 0], 0.028, 'metal', SILVER, { sides: 14 });
  b.dish(0.225, { at: [0.45, 1.08, 0], turn: [0, 0, -1.15] });
  b.box([0.07, 0.03, 0.64], 'metal', SILVER, { at: [0.4, 1.4, 0] });
  for (const z of [-0.26, -0.11, 0.11, 0.26]) {
    b.box([0.15, 0.1, 0.09], 'foil', SILVER, { at: [0.41, 1.46, z] });
    b.tube(0.03, 0.02, 'mirror', [0.02, 0.02, 0.03], { at: [0.495, 1.46, z], sides: 18 });
  }
  // Arm with its sensor, folded at the front
  b.rod([0.6, 0.44, -0.3], [0.68, 0.36, 0.28], 0.024, 'paint', WHITE, { sides: 12 });
  b.tube(0.045, 0.09, 'paint', WHITE, { axis: 'y', at: [0.69, 0.34, 0.3], sides: 18 });
  for (const z of [-0.12, 0.12]) b.tube(0.025, 0.05, 'mirror', [0.02, 0.02, 0.03], { at: [0.58, 0.49, z], sides: 16 });
  return b.parts;
}

// ─── Zhurong ─────────────────────────────────────────────────
function buildZhurong() {
  const b = new Builder();
  const deck = 0.95;
  b.box([1.5, 0.42, 0.9], 'foil', GOLD, { at: [0, deck - 0.21, 0] });
  b.box([1.46, 0.02, 0.86], 'paint', WHITE, { at: [0, deck + 0.01, 0] });
  b.box([0.008, 0.12, 0.18], 'paint', FLAG_RED, { at: [0.76, deck - 0.12, 0.26] });
  rockerWheels(b, { wheels: [0.85, 0, -0.85], radius: 0.15, width: 0.2, track: 1.3, bodyHeight: 0.6, bodySide: 0.46 });
  // Two wings on each side, spread like those of a butterfly
  for (const side of SIDES) {
    for (const [x, sweep] of [[0.42, 0.42], [-0.62, -0.36]]) {
      const turn = [side * 0.06, -side * sweep * 0.9, 0];
      const at = [x + sweep * 0.42, deck + 0.05, side * 0.92];
      b.box([0.86, 0.02, 0.94], 'paint', GREY, { at, turn });
      b.box([0.83, 0.012, 0.91], 'cells', BLACK_CELLS, { at: [at[0], at[1] + 0.016, at[2]], turn });
      b.rod([x * 0.8, deck - 0.02, side * 0.42], [at[0], at[1] - 0.01, side * 0.6], 0.02, 'metal', SILVER);
    }
    b.rod([-0.2, deck, side * 0.38], [-0.24, deck + 0.52, side * 0.52], 0.008, 'metal', SILVER);
  }
  // Mast with the camera bar
  b.rod([0.6, deck, 0], [0.6, 1.72, 0], 0.045, 'paint', WHITE, { sides: 18 });
  b.box([0.14, 0.13, 0.4], 'paint', WHITE, { at: [0.61, 1.78, 0] });
  for (const z of [-0.14, 0.14]) b.tube(0.036, 0.03, 'mirror', [0.02, 0.02, 0.03], { at: [0.69, 1.78, z], sides: 20 });
  // Dish at the back, and the two round windows that store the Sun's heat
  b.rod([-0.62, deck, 0.1], [-0.62, 1.22, 0.1], 0.022, 'metal', SILVER, { sides: 12 });
  b.dish(0.2, { at: [-0.62, 1.24, 0.1], turn: [0.5, 0, 0.4] });
  for (const x of [-0.18, 0.22]) b.tube(0.17, 0.03, 'mirror', [0.05, 0.05, 0.07], { axis: 'y', at: [x, deck + 0.03, 0], sides: 36 });
  b.tube(0.07, 0.3, 'paint', [0.5, 0.2, 0.07], { axis: 'y', at: [0.36, deck + 0.17, -0.3], sides: 20 });
  return b.parts;
}

export const LANDED_MODELS = {
  'lunokhod-1': { build: () => buildLunokhod({ isSecond: false }), detailTriangles: 60_000 },
  'lunokhod-2': { build: () => buildLunokhod({ isSecond: true }), detailTriangles: 60_000 },
  'luna-sampler': { build: buildLunaSampler },
  'luna-ramps': { build: buildLunaRamps },
  surveyor: { build: buildSurveyor },
  change: { build: buildChangeLander },
  yutu: { build: buildYutu },
  zhurong: { build: buildZhurong },
  'lunar-rover': { build: buildLunarRover, detailTriangles: 80_000 },
};
