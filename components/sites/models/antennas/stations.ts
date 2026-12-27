/**
 * stations.ts
 *
 * Dishes of ground stations that follow satellites, 4 m to 26 m across. Only
 * their diameters are published; what they stand on follows photographs of each.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit } from '../kit';
import { addCabin, addFrustum, column, newMount, polygon, rectangle, type ColumnShape, type Mount } from '../mounts';
import { addFocus, addFramework, addMirror, panelRings, surfaceAt, type Bowl, type FocusShape } from '../reflector';
import type { SteerableModel } from '../steerable';
import { CONCRETE, DARK_GREY, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, SAFETY_RED, sheeted, WHITE, type Surface } from '../surfaces';
import { classicDish } from './classic';
import type { AntennaSizes } from './sizes';

interface StationLook {
  /** Height of the axle, metres. */
  axle: number;
  legs: 3 | 4;
  legKind?: FocusShape['kind'];
  mount: Mount;
  back?: Surface;
  /** Half the distance between the bearings. */
  bearing: number;
  ribs?: number;
  extras?: (kit: Kit, bowl: Bowl) => void;
}

function stationDish(diameter: number, { axle, legs, legKind = 'tube', mount, back = WHITE, bearing, ribs = 16, extras }: StationLook): SteerableModel {
  const radius = diameter / 2;
  const focal = diameter * 0.37;
  const vertex = diameter * 0.12;
  const arm = diameter * 0.035;
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, Math.max(2, Math.round(radius / 1.9)), ribs, { seam: 0.008 }), hole: diameter * 0.03, sides: Math.max(48, ribs * 3) },
    framework: { ribs, bays: Math.max(3, Math.round(radius / 2)), hub: radius * 0.24, depth: diameter * 0.085, rimDepth: diameter * 0.02, bar: Math.max(0.05, diameter * 0.0058), steel: back, isBraced: diameter > 12 },
    focus: { legs, foot: radius * 0.68, mirror: diameter * 0.12, mirrorHeight: focal * 0.88, leg: diameter * (legKind === 'tube' ? 0.012 : 0.045), kind: legKind, bays: 8, start: legs === 3 ? Math.PI / 2 : Math.PI / 4, sides: 28 },
    cone: { width: diameter * 0.075, height: diameter * 0.075, top: diameter * 0.05 },
    axle, mount,
    extras: (kit, bowl) => {
      // The hub: a drum on two cheeks that hang on the axle, with a balance weight on arms behind
      kit.shell(sheeted('#e6e8e5', { width: 1.6, height: 1.6 }), [[radius * 0.14, vertex * 0.3], [radius * 0.25, vertex * 0.55], [radius * 0.25, vertex - 0.02]], { sides: 28 });
      kit.disc(LIGHT_GREY, [0, vertex * 0.3, 0], [0, -1, 0], radius * 0.14, 28);
      for (const side of [-1, 1]) {
        kit.bar(WHITE, [side * bearing * 0.62, -arm * 0.6, 0], [side * bearing * 0.62, vertex * 0.6, 0], arm, arm * 3, { up: [0, 0, 1] });
        kit.bar(WHITE, [side * bearing * 0.62, 0, arm], [side * bearing * 0.62, -vertex * 0.7, vertex * 1.25], arm * 0.8, arm * 1.3);
      }
      kit.box(LIGHT_GREY, [0, -vertex * 0.8, vertex * 1.36], [bearing * 1.7, arm * 2.2, arm * 2.4]);
      kit.pipe(LIGHT_GREY, [-bearing, 0, 0], [bearing, 0, 0], arm * 0.8, { sides: 18 });
      extras?.(kit, bowl);
    },
  });
}

/** Red lamps on the rim that warn aircraft. */
function addWarningLamps(kit: Kit, bowl: Bowl): void {
  for (const angle of [0, Math.PI]) {
    const at: Point = [Math.cos(angle) * bowl.radius, surfaceAt(bowl, bowl.radius) + 0.1, 0];
    kit.pipe(SAFETY_RED, at, [at[0], at[1] + 0.3, 0], 0.12, { sides: 10, isCapped: true });
  }
}

/** A railed platform round a column. */
function addGallery(kit: Kit, y: number, inner: number, outer: number): void {
  kit.shell(GALVANISED, [[inner, y - 0.12], [outer, y - 0.12], [outer, y], [inner, y]], { sides: 32 });
  kit.railing(WHITE, polygon(16, outer - 0.06).map(([x, z]) => [x, y, z]), { isClosed: true });
}

const steelTower = (shape: Omit<ColumnShape, 'surface'>): Mount => column({ ...shape, surface: sheeted('#e8eae7', { width: 6.2, height: 2.4, seam: 0.012, dirt: 0.4 }) });

/** NOAA's 13 m dishes: three straight legs, a slim column that widens to a cone at the ground. */
export function slimPedestal({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.66;
  const mount = steelTower({ axle, foot: diameter * 0.3, neck: diameter * 0.15, head: axle - diameter * 0.19, bearing: diameter * 0.12, arm: diameter * 0.055 });
  return stationDish(diameter, { axle, legs: 3, mount, bearing: diameter * 0.12 });
}

/** NOAA's 16.4 m dishes for the GOES satellites: a stout pedestal on a cone with a railed platform. */
export function stoutPedestal({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.62;
  const head = axle - diameter * 0.17;
  const { fixed, turning } = steelTower({ axle, foot: diameter * 0.34, neck: diameter * 0.24, head, bearing: diameter * 0.15, arm: diameter * 0.06 });
  addGallery(fixed, head * 0.72, diameter * 0.12, diameter * 0.2);
  fixed.ladder(GALVANISED, [diameter * 0.19, 0.4, 0], [diameter * 0.19, head * 0.72, 0], [1, 0, 0], true);
  return stationDish(diameter, { axle, legs: 4, mount: { fixed, turning }, bearing: diameter * 0.15 });
}

/** A round tower with a railed platform, lattice legs over the dish: NOAA's 21 m antenna at Gilmore Creek. */
export function roundTower({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.72;
  const head = axle - diameter * 0.16;
  const { fixed, turning } = steelTower({ axle, foot: diameter * 0.24, neck: diameter * 0.22, head, bearing: diameter * 0.14, arm: diameter * 0.055 });
  addGallery(fixed, head - 1, diameter * 0.11, diameter * 0.18);
  fixed.ladder(GALVANISED, [diameter * 0.123, 0.4, 0], [diameter * 0.123, head - 1, 0], [1, 0, 0], true);
  return stationDish(diameter, { axle, legs: 4, legKind: 'flat-lattice', mount: { fixed, turning }, bearing: diameter * 0.14, ribs: 24 });
}

/** A tall tower that tapers all the way up, balance arms behind the dish and red lamps: 11.3 m at Wallops, 15 m and 13 m at Kiruna. */
export function taperedTower({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.95;
  const { fixed, turning } = newMount();
  const [foot, neck, head] = [diameter * 0.17, diameter * 0.085, axle - diameter * 0.2];
  fixed.prism(CONCRETE, polygon(8, foot * 1.8, Math.PI / 8), -1.2, 0.3);
  addFrustum(fixed, sheeted('#e8eae7', { width: 40, height: 2.8, seam: 0.012, dirt: 0.4 }), 16, [0.3, foot], [head, neck]);
  fixed.door(painted('#8b9498'), LIGHT_GREY, [0, 0.3, foot * 0.97], [0, 0, 1], 0.85, 2);
  addGallery(fixed, head - 0.5, neck, neck + 1);
  const [bearing, arm] = [diameter * 0.13, diameter * 0.055];
  turning.pipe(LIGHT_GREY, [0, head, 0], [0, head + arm * 0.6, 0], neck * 1.25, { sides: 28, isCapped: true });
  turning.box(WHITE, [0, head + arm * 1.1, 0], [bearing * 2 + arm, arm * 1.1, neck * 2.2]);
  for (const side of [-1, 1]) turning.bar(WHITE, [side * bearing, head + arm, 0], [side * bearing, axle + arm * 0.5, 0], arm * 0.8, neck * 2, { up: [0, 0, 1] });
  turning.box(LIGHT_GREY, [0, head + arm * 2, neck * 1.2], [bearing, arm, arm * 1.2]);
  return stationDish(diameter, { axle, legs: 4, mount: { fixed, turning }, bearing, extras: addWarningLamps });
}

/** A smooth white cylinder that widens under the dish, and a grey back: the 18.3 m and 19 m dishes at White Sands. */
export function flaredCylinder({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.68;
  const head = axle - diameter * 0.15;
  const { fixed, turning } = newMount();
  const [r, flare] = [diameter * 0.125, diameter * 0.17];
  const skin = sheeted('#eef0ee', { width: 40, height: 2.6, seam: 0.01, dirt: 0.3 });
  fixed.shell(CONCRETE, [[r * 1.7, -1.2], [r * 1.7, 0.3], [0, 0.3]], { sides: 40 });
  fixed.shell(skin, [[r, 0.3], [r, head * 0.74], [flare, head - 0.3], [flare, head]], { sides: 40 });
  fixed.door(painted('#8b9498'), LIGHT_GREY, [0, 0.3, r - 0.03], [0, 0, 1], 1, 2.1);
  fixed.ladder(GALVANISED, [r, 0.4, 0], [r, head * 0.74, 0], [1, 0, 0], true);
  const [bearing, arm] = [diameter * 0.15, diameter * 0.055];
  turning.pipe(WHITE, [0, head, 0], [0, head + 0.6, 0], flare * 0.96, { sides: 40, isCapped: true });
  turning.railing(WHITE, polygon(18, flare * 0.92).map(([x, z]) => [x, head + 0.6, z]), { isClosed: true });
  for (const side of [-1, 1]) turning.bar(WHITE, [side * bearing, head + 0.6, 0], [side * bearing, axle + arm * 0.5, 0], arm * 0.9, flare * 0.9, { up: [0, 0, 1] });
  turning.box(LIGHT_GREY, [0, head + 1.4, flare * 0.4], [bearing * 1.2, 1.4, 1.2]);
  return stationDish(diameter, { axle, legs: 4, mount: { fixed, turning }, bearing, ribs: 24, back: painted('#aab0b2') });
}

/** Small dishes on a stout cylinder with steps and a railing. */
export function stubPedestal({ diameter }: AntennaSizes): SteerableModel {
  const axle = Math.max(2.6, diameter * 0.75);
  const foot = Math.max(0.9, diameter * 0.26);
  const { fixed, turning } = column({ axle, foot, neck: foot * 0.9, head: axle - diameter * 0.2, bearing: diameter * 0.14, arm: diameter * 0.07, hasDoor: axle > 4 });
  return stationDish(diameter, { axle, legs: 4, mount: { fixed, turning }, bearing: diameter * 0.14, ribs: 12 });
}

/** Wallops' 18 m antenna A: no legs, but a white horn that flares out of the dish; grey diagonal beams on a turntable. */
export function hornFed({ diameter }: AntennaSizes): SteerableModel {
  const axle = diameter * 0.5;
  const { fixed, turning } = newMount();
  const steel = painted('#8f979a');
  const r = diameter * 0.2;
  fixed.shell(CONCRETE, [[r * 1.35, -1.2], [r * 1.35, 0.8], [0, 0.8]], { sides: 48 });
  turning.shell(LIGHT_GREY, [[r, 0.8], [r, 1.5], [0, 1.5]], { sides: 48 });
  const bearing = diameter * 0.17;
  for (const side of [-1, 1]) {
    for (const z of [-r * 0.8, r * 0.8]) turning.girder(steel, [side * r * 0.55, 1.5, z], [side * bearing, axle - 0.2, 0], 0.5, 0.6, [1, 0, 0]);
    turning.girder(steel, [side * r * 0.55, 1.7, -r * 0.8], [side * r * 0.55, 1.7, r * 0.8], 0.4, 0.5);
    turning.box(LIGHT_GREY, [side * bearing, axle, 0], [0.9, 1.1, 1.5]);
    turning.girder(steel, [side * r * 0.55, 1.6, r * 0.8], [0, axle * 0.62, r * 0.5], 0.3, 0.4);
  }
  addCabin(turning, [0, 1.5, 0], [r, 2.4, r], { windows: 1 });
  const radius = diameter / 2;
  const bowl: Bowl = { radius, focal: diameter * 0.37, vertex: diameter * 0.12 };
  return classicDish({
    bowl,
    mirror: { panels: panelRings(radius, 5, 24, { seam: 0.01 }), hole: 0.9, sides: 72 },
    framework: { ribs: 24, bays: 5, hub: radius * 0.24, depth: diameter * 0.085, rimDepth: diameter * 0.02, bar: 0.1 },
    // The second mirror lies on the wide end of the horn
    focus: { legs: 3, foot: 1, mirror: diameter * 0.13, mirrorHeight: bowl.focal * 0.86, leg: 0.05, kind: 'tube', sides: 32 },
    axle, mount: { fixed, turning },
    extras: kit => {
      kit.pipe(WHITE, [0, bowl.vertex, 0], [0, bowl.vertex + bowl.focal * 0.86, 0], 0.75, { endRadius: diameter * 0.066, sides: 32 });
      kit.shell(LIGHT_GREY, [[radius * 0.1, 0.4], [radius * 0.25, bowl.vertex * 0.6], [radius * 0.25, bowl.vertex]], { sides: 28 });
      for (const side of [-1, 1]) kit.bar(WHITE, [side * bearing * 0.8, 0, 0], [side * radius * 0.2, bowl.vertex * 0.7, 0], 0.5, 1.4, { up: [0, 0, 1] });
      kit.pipe(LIGHT_GREY, [-bearing, 0, 0], [bearing, 0, 0], 0.4, { sides: 18 });
    },
  });
}

// ─── Antennas that tip about two level axes ──────────────────

/**
 * NASA's 26 m antennas of the 1960s tip about two level axes, one above the
 * other, so that a satellite may pass straight overhead without a sudden turn.
 * The lower axis runs north to south.
 */
export function crossedAxes({ diameter, baseHeight = 0 }: AntennaSizes & { baseHeight?: number }): SteerableModel {
  const radius = diameter / 2;
  const lower = baseHeight + diameter * 0.72;
  const gap = diameter * 0.13;
  const tower = new Kit();
  const top = lower - diameter * 0.035;
  const [foot, head] = [diameter * 0.26, diameter * 0.12];
  const corners = (y: number): Point[] => {
    const half = foot + ((head - foot) * (y - baseHeight)) / (top - baseHeight);
    return [[-half, y, -half], [half, y, -half], [half, y, half], [-half, y, half]];
  };
  const levels = [0, 0.3, 0.56, 0.79, 1].map(share => baseHeight + 0.5 + (top - baseHeight - 0.5) * share);
  for (const [x, , z] of corners(baseHeight)) tower.box(CONCRETE, [x, baseHeight - 0.4, z], [2.4, 2, 2.4]);
  levels.slice(1).forEach((y, k) => {
    const [low, high] = [corners(levels[k]), corners(y)];
    low.forEach((p, i) => {
      const next = (i + 1) % 4;
      tower.bar(WHITE, p, high[i], 0.42).bar(WHITE, high[i], high[next], 0.28).bar(WHITE, p, high[next], 0.2, 0.2, { isOpen: true }).bar(WHITE, low[next], high[i], 0.2, 0.2, { isOpen: true });
    });
  });
  tower.deck(GALVANISED, WHITE, rectangle(head * 3.2, head * 3.2), top - 1.2);
  tower.ladder(GALVANISED, [foot * 1.06, baseHeight + 0.6, 1], [head * 1.2, top - 1.2, 1], [1, 0, 0], true);
  if (baseHeight > 0) {
    // The 14.2 m antenna at Wallops stands on a small building
    tower.prism(sheeted('#eceae4', { width: 4, height: 2.8 }), rectangle(foot * 2.8, foot * 2.8), -0.6, baseHeight, LIGHT_GREY);
    tower.door(painted('#7b868c'), OFF_WHITE, [0, 0, foot * 1.4], [0, 0, 1]).window(OFF_WHITE, [2.4, baseHeight * 0.55, foot * 1.4], [0, 0, 1], 1.1, 0.9, { panes: 2 });
  }
  for (const z of [-head, head]) tower.box(LIGHT_GREY, [0, lower - 0.2, z], [1.8, 1.6, 1]);

  const gear = (kit: Kit, r: number, isAlongX: boolean) => {
    const steps = 22;
    const at = (share: number, own: number, off: number): Point => {
      const [a, b] = [Math.cos(share * Math.PI) * own, -Math.sin(share * Math.PI) * own];
      return isAlongX ? [a, b, off] : [off, b, a];
    };
    for (const off of [-head * 0.45, head * 0.45]) {
      for (let k = 0; k < steps; k++) {
        const [a, b] = [k / steps, (k + 1) / steps];
        kit.bar(WHITE, at(a, r, off), at(b, r, off), 0.36, 0.5, { up: at((a + b) / 2, 1, 0), isOpen: true });
        kit.bar(DARK_GREY, at(a, r + 0.28, off), at(b, r + 0.28, off), 0.2, 0.1, { up: at((a + b) / 2, 1, 0), isOpen: true });
      }
      for (let k = 0; k <= 6; k++) kit.bar(WHITE, at(k / 6, r, off), at(k / 6, 0.5, off), 0.22, 0.3);
      kit.bar(WHITE, at(0, r, off), at(1, r, off), 0.36, 0.5);
    }
  };
  // The cradle on the lower axis carries the bearings of the upper one
  const cradle = new Kit();
  gear(cradle, diameter * 0.17, true);
  cradle.pipe(LIGHT_GREY, [0, 0, -head * 1.1], [0, 0, head * 1.1], 0.55, { sides: 20, isCapped: true });
  for (const x of [-head, head]) for (const z of [-head * 0.45, head * 0.45]) cradle.bar(WHITE, [x * 0.9, 0, z], [x, gap, 0], 0.42);
  for (const x of [-head, head]) cradle.box(LIGHT_GREY, [x, gap, 0], [0.9, 1.4, 1.6]);
  cradle.box(LIGHT_GREY, [0, -diameter * 0.12, 0], [2.4, 1.6, head * 0.8]);

  const dish = new Kit();
  const bowl: Bowl = { radius, focal: diameter * 0.42, vertex: diameter * 0.115 };
  gear(dish, diameter * 0.155, false);
  dish.pipe(LIGHT_GREY, [-head, 0, 0], [head, 0, 0], 0.5, { sides: 20 });
  addMirror(dish, bowl, { panels: panelRings(radius, 6, 32, { seam: 0.012 }), hole: 0.6, sides: 96 });
  addFramework(dish, bowl, { ribs: 24, bays: 6, hub: radius * 0.24, depth: diameter * 0.09, rimDepth: diameter * 0.018, bar: 0.13 });
  const height = addFocus(dish, bowl, { legs: 4, foot: radius * 0.66, mirror: diameter * 0.1, mirrorHeight: bowl.focal * 0.92, leg: 0.95, kind: 'lattice', bays: 9, cabin: { width: 1.8, height: 1.4, isOpen: true } });
  for (const side of [-1, 1]) for (const z of [-1, 1]) dish.bar(WHITE, [side * head * 0.45, 0, z * diameter * 0.15], [side * radius * 0.2, bowl.vertex - diameter * 0.05, z * radius * 0.2], 0.34);

  const object = new THREE.Group();
  const [lowerJoint, upperJoint] = [cradle.build(), dish.build()];
  lowerJoint.position.y = lower;
  upperJoint.position.y = gap;
  lowerJoint.add(upperJoint);
  object.add(tower.build(), lowerJoint);
  const model: SteerableModel = {
    object, height: lower + gap + height, radius,
    aim(azimuth, elevation) {
      const [east, up, south] = [Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)];
      lowerJoint.rotation.z = Math.atan2(-east, up);
      upperJoint.rotation.x = Math.asin(south);
    },
  };
  model.aim(0, Math.PI / 2);
  return model;
}

/** Wallops' 14.2 m antenna: legs and curved gears on top of a small building. */
export const onBuilding = ({ diameter }: AntennaSizes): SteerableModel => crossedAxes({ diameter, baseHeight: 3.4 });
