/**
 * deep-space.ts
 *
 * 34 m and 35 m antennas that talk to spacecraft far from Earth, apart from
 * NASA's beam waveguide ones, which come from NASA's own model.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import type { Kit } from '../kit';
import { addCabin, addFrustum, alidade, newMount, polygon, rectangle, type Mount } from '../mounts';
import { panelRings } from '../reflector';
import type { SteerableModel } from '../steerable';
import { CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, sheeted, WHITE } from '../surfaces';
import { classicDish } from './classic';
import type { AntennaSizes } from './sizes';

/** NASA's 34 m high-efficiency antennas: a steep frame on a square of wheels with its rooms inside. */
export function dsnHef({ diameter, focal = 11.81, subreflector = 3.43 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const axle = 16.2; // measured in NASA's photograph PIA26717, against the 34 m dish
  const vertex = 5.6;
  const mirrorHeight = 10.33;
  const mount = alidade({ track: 20, rail: 0.75, axle, bearing: 5.2, member: 0.72, wheels: 2, wheel: 0.8, waist: 0.5 });
  const { turning } = mount;
  const room = { color: '#e4e6e3', rib: 0 };
  addCabin(turning, [6.4, 2.4, 1.4], [5.6, 4.4, 7.4], { ...room, windows: 1 });
  addCabin(turning, [-6.2, 2.4, 0.6], [4.6, 3.6, 5.4], { ...room, windows: 0 });
  turning.railing(WHITE, rectangle(5.4, 7.2, [6.4, 1.4]).map(([x, z]) => [x, 7, z]), { isClosed: true });
  turning.deck(GALVANISED, WHITE, rectangle(12, 3, [0, 5]), axle - 4.4);
  turning.stair(GALVANISED, WHITE, [-3, axle - 7.6, 6.9], [2.4, axle - 4.4, 6.9]);
  for (const side of [-1, 1]) turning.pipe(OFF_WHITE, [side * 2, axle - 4.3, 4.6], [side * 2, axle - 2.4, 4.6], 0.55, { sides: 18, isCapped: true });
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 12, 48, { seam: 0.012 }), hole: 1.2 },
    framework: { ribs: 24, bays: 8, hub: 6.4, depth: 4.6, rimDepth: 1.3, bar: 0.17 },
    focus: { legs: 4, foot: radius * 0.42, mirror: subreflector, mirrorHeight, leg: 1.5, kind: 'lattice', bays: 9, cabin: { width: 2, height: 2.6, isOpen: true } },
    // The feed looks out of a slender cone, 4.9 m above the dish
    cone: { width: 2.3, height: 4.915, top: 1.1 },
    hub: { width: 13.6, bearing: 5.2, girder: 0.42, depth: 4.2, clad: false },
    gear: { radius: 6.6, offsets: [0], width: 0.6, sweep: Math.PI * 0.9, spokes: 6, counterweight: { width: 6.4, height: 1.8, depth: 3, drop: 3.4 } },
    axle, mount,
  });
}

/**
 * 34 m and 32 m beam waveguide antennas that NASA's model does not show: a wide
 * tube in the middle of the frame leads the signal from the dish to a room below.
 */
export function beamWaveguide({ diameter, subreflector = diameter * 0.1, legs = 4 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const focal = diameter * 0.35;
  const axle = diameter * 0.5;
  const mount = alidade({ track: diameter * 0.55, rail: 0.7, axle, bearing: 5, member: 0.68, wheels: 2, wheel: 0.8, waist: 0.52 });
  const { turning } = mount;
  turning.pipe(sheeted('#eceeec', { width: 2.2, height: 2.4 }), [0, 1.2, 0], [0, axle - 2.6, 0], 1.5, { sides: 28, isCapped: true });
  addCabin(turning, [4.2, 2.4, 3.4], [4, 2.8, 3.4], { windows: 1 });
  addCabin(turning, [-4.4, 2.4, -3], [3.4, 2.6, 3], { windows: 0 });
  return classicDish({
    bowl: { radius, focal, vertex: 5 },
    mirror: { panels: panelRings(radius, 9, 48, { seam: 0.012 }), hole: 1.25 },
    framework: { ribs: 24, bays: 7, hub: 5.6, depth: 4, rimDepth: 1, bar: 0.16 },
    focus: { legs, foot: radius * (legs === 3 ? 0.62 : 0.5), mirror: subreflector, mirrorHeight: focal * 0.9, leg: 1.1, kind: legs === 3 ? 'flat-lattice' : 'lattice', bays: 11, cabin: { width: 1.8, height: 2, isOpen: true } },
    cone: { width: 2.5, height: 0.25, top: 2.4 },
    hub: { width: 11.6, bearing: 5, girder: 0.4, depth: 3.6, clad: false },
    gear: { radius: 6, offsets: [0], width: 0.6, sweep: Math.PI * 0.9, spokes: 6, counterweight: { width: 6, height: 1.7, depth: 3, drop: 3.2 } },
    axle, mount,
  });
}

/** Turns "up" into "east": what is built standing then lies along the axle. */
const LYING = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);

/** ESA's tower: a ten-sided building with a leaning roof, and a head that carries the rooms and the bearings. */
function esaTower(axle: number): Mount {
  const { fixed, turning } = newMount();
  const wall = sheeted('#e6e6e1', { width: 4.6, height: 1.5, seam: 0.025, dirt: 0.35 });
  const [foot, eaves, neck, top] = [7.7, 6.4, 3.3, 12.4];
  fixed.shell(CONCRETE, [[15, -1], [15, 0.15], [0, 0.15]], { sides: 48 });
  addFrustum(fixed, wall, 10, [0, foot], [eaves, foot], Math.PI / 10);
  addFrustum(fixed, wall, 10, [eaves, foot], [top - 1, neck], Math.PI / 10);
  fixed.shell(WHITE, [[neck, top - 1.1], [neck + 0.7, top - 1], [neck + 0.7, top - 0.8], [neck - 0.3, top - 0.8], [neck - 0.3, top]], { sides: 40 });
  fixed.railing(WHITE, polygon(20, neck + 0.62).map(([x, z]) => [x, top - 0.8, z]), { isClosed: true });
  fixed.door(painted('#9aa3a6'), LIGHT_GREY, [0, 0.15, foot * 0.951 - 0.02], [0, 0, 1], 1.8, 2.4);
  // The air conditioners under their porch, and the duct that cools the rooms
  fixed.at([-foot * 0.92, 0, foot * 0.42], 0, kit => {
    kit.box(LIGHT_GREY, [-1, 3.05, 0], [3, 0.14, 6]);
    for (const z of [-2.8, 2.8]) kit.pipe(WHITE, [-2.3, 0.1, z], [-2.3, 3, z], 0.07);
    for (const z of [-2, -0.7, 0.6, 1.9]) {
      kit.box(OFF_WHITE, [-0.9, 0.85, z], [0.8, 1.3, 1.1]);
      kit.pipe(DARK_GREY, [-1.31, 0.9, z], [-1.33, 0.9, z], 0.42, { sides: 18, isCapped: true });
    }
  });
  addCabin(fixed, [foot + 6, 0.15, -1], [6, 2.4, 4], { windows: 0, rib: 0 });
  const duct: Point[] = [[foot * 0.86, 5, -1], [foot + 1.2, 5, -1], [foot + 2, 4.2, -1], [foot + 2.6, 2.6, -1], [foot + 3.4, 1.8, -1], [foot + 5, 1.8, -1]];
  duct.slice(1).forEach((end, k) => fixed.pipe(OFF_WHITE, duct[k], end, 0.62, { sides: 16, isCapped: true }));

  turning.pipe(LIGHT_GREY, [0, top, 0], [0, top + 0.7, 0], neck + 0.1, { sides: 40, isCapped: true });
  const clad = sheeted('#eceeec', { width: 2.6, height: 2.2, seam: 0.02, dirt: 0.3 });
  const floor = top + 0.7;
  turning.at([0, 0, 0], 0, kit => {
    // The room leans outwards from the turntable to the bearings
    const low = rectangle(8.4, 6.4);
    const high = rectangle(10, 7.4);
    low.forEach(([x, z], k) => {
      const next = (k + 1) % 4;
      kit.quad(clad, [x, floor, z], [low[next][0], floor, low[next][1]], [high[next][0], axle - 3, high[next][1]], [high[k][0], axle - 3, high[k][1]]);
    });
    kit.underside(LIGHT_GREY, low, floor).plate(LIGHT_GREY, high, axle - 3);
    kit.railing(WHITE, high.map(([x, z]) => [x, axle - 3, z]), { isClosed: true });
  });
  turning.deck(GALVANISED, WHITE, rectangle(9, 1.6, [0, 4.5]), axle - 5, { rails: [0, 1, 3] });
  turning.stair(GALVANISED, WHITE, [-3.4, axle - 5, 4.7], [1.4, axle - 3, 4.7], 0.8);
  for (const side of [-1, 1]) {
    turning.bar(clad, [side * 4.1, axle - 3.2, 0], [side * 4.1, axle + 0.9, 0], 1.3, 3.4, { up: [0, 0, 1] });
    addCabin(turning, [side * 2, axle - 3, 1.6], [2.6, 2.3, 2.6], { windows: 1, hasDoor: false });
  }
  return { fixed, turning };
}

/** Balance weights shaped like half discs, with the gear on their round edge, tied by a beam. */
function esaSectors(kit: Kit): void {
  const reach = 7;
  const clad = sheeted('#eceeec', { width: 3.4, height: 3.4, seam: 0.02, dirt: 0.3 });
  const arc = Array.from({ length: 25 }, (_, k) => [Math.sin((k / 24) * Math.PI) * reach - 0.6, Math.cos((k / 24) * Math.PI) * reach] as const);
  kit.within(LYING, lying => {
    for (const side of [-1, 1]) lying.prism(clad, arc, side * 5.9 - 0.85, side * 5.9 + 0.85).underside(clad, arc, side * 5.9 - 0.85);
  });
  for (const side of [-1, 1]) {
    arc.slice(1).forEach(([drop, z], k) => kit.bar(DARK_GREY, [side * 5.5, -arc[k][0] * 1.01, arc[k][1] * 1.01], [side * 5.5, -drop * 1.01, z * 1.01], 0.36, 0.1, { up: [0, -drop, z], isOpen: true }));
    kit.pipe(LIGHT_GREY, [side * 4.6, 0, 0], [side * 7, 0, 0], 0.9, { sides: 24, isCapped: true });
  }
  kit.pipe(WHITE, [-5.2, -1.2, 6.6], [5.2, -1.2, 6.6], 0.34, { sides: 14 });
}

/** China's 35 m antennas at Kashgar and Neuquén: a faceted ring joins the dish to a tall, boxy head with platforms on its sides. */
export function turningHead35({ diameter }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const [axle, focal, vertex] = [18.6, diameter * 0.35, 5.2];
  const { fixed, turning } = newMount();
  const wall = sheeted('#e6e6e1', { width: 3, height: 2, seam: 0.025, dirt: 0.35 });
  const [foot, neck, top] = [5.6, 3.4, 8.8];
  fixed.shell(CONCRETE, [[11, -1], [11, 0.15], [0, 0.15]], { sides: 48 });
  fixed.shell(wall, [[foot, 0.1], [foot, 3.4], [neck, top - 1], [neck, top]], { sides: 40 });
  fixed.door(painted('#9aa3a6'), LIGHT_GREY, [0, 0.15, foot - 0.02], [0, 0, 1], 1.5, 2.3);
  turning.pipe(LIGHT_GREY, [0, top, 0], [0, top + 0.6, 0], neck + 0.4, { sides: 40, isCapped: true });
  const clad = sheeted('#eceeec', { width: 2.4, height: 2.4, seam: 0.02, dirt: 0.3 });
  turning.prism(clad, rectangle(8.2, 7.2), top + 0.6, axle - 3.2, LIGHT_GREY).underside(LIGHT_GREY, rectangle(8.2, 7.2), top + 0.6);
  for (const side of [-1, 1]) {
    turning.prism(clad, rectangle(1.7, 5.2, [side * 4.2, 0]), axle - 3.2, axle + 1.6, LIGHT_GREY);
    turning.deck(GALVANISED, WHITE, rectangle(1.5, 7.2, [side * 5.8, 0]), axle - 3.2, { rails: side > 0 ? [0, 1, 2] : [0, 2, 3] });
    turning.deck(GALVANISED, WHITE, rectangle(1.5, 7.2, [side * 4.9, 0]), top + 1, { rails: side > 0 ? [0, 1, 2] : [0, 2, 3] });
    turning.stair(GALVANISED, WHITE, [side * 4.9, top + 1, 3], [side * 5.6, axle - 3.2, -2.4], 0.8);
  }
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 9, 64, { seam: 0.012 }), color: '#f1f2f0', hole: 1.4 },
    framework: { ribs: 32, bays: 7, hub: 5.4, depth: 3.6, rimDepth: 1.2, bar: 0.16 },
    focus: { legs: 4, foot: radius * 0.62, mirror: 4, mirrorHeight: focal * 0.93, leg: 1.4, kind: 'flat-lattice', bays: 11, cabin: { width: 1.8, height: 1.8, isOpen: true } },
    cone: { width: 2.8, height: 0.5, top: 2.7 },
    axle, mount: { fixed, turning },
    extras: kit => {
      addFrustum(kit, clad, 12, [-1.2, 3.1], [1.6, 5.5]);
      addFrustum(kit, clad, 12, [1.6, 5.5], [2.6, 5.5]);
      kit.box(LIGHT_GREY, [0, -2.6, 0], [5.6, 2.8, 4]);
      kit.pipe(LIGHT_GREY, [-5.4, 0, 0], [5.4, 0, 0], 0.8, { sides: 24, isCapped: true });
    },
  });
}

/** ESA's 35 m antennas at New Norcia, Cebreros and Malargüe: 40 m tall when they look straight up. */
export function esa35({ diameter, overallHeight = 40, subreflector = 4.2 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const axle = 20.4;
  const focal = diameter * 0.35;
  const vertex = 4.6;
  const mirrorHeight = focal * 0.93;
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 9, 64, { seam: 0.012 }), color: '#f1f2f0', hole: 1.9 },
    framework: { ribs: 32, bays: 7, hub: 5.6, depth: 3.6, rimDepth: 1.3, bar: 0.16 },
    focus: { legs: 4, foot: radius * 0.62, mirror: subreflector, mirrorHeight, leg: 1.5, kind: 'flat-lattice', bays: 11, start: 0, cabin: { width: 1.8, height: overallHeight - axle - vertex - mirrorHeight - 1.2, isOpen: true } },
    cone: { width: 3.8, height: 0.7, top: 3.8, isDark: false },
    hub: { width: 11, bearing: 5.2, girder: 0.4, depth: 3 },
    axle, mount: esaTower(axle),
    extras: esaSectors,
  });
}
