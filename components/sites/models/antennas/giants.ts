/**
 * giants.ts
 *
 * The big single dishes, one design each. Diameters, focal lengths, rails and
 * heights are published (scripts/sites/facts says where); the steelwork between
 * them follows photographs of each antenna.
 */

import { ring } from '../assembly';
import type { Kit } from '../kit';
import { addCabin, addWindowRows, alidade, newMount, polygon, rectangle } from '../mounts';
import { panelRings, surfaceAt, type Bowl } from '../reflector';
import type { SteerableModel } from '../steerable';
import { CONCRETE, GALVANISED, LIGHT_GREY, OFF_WHITE, painted, sheeted, WHITE, wireMesh } from '../surfaces';
import { classicDish } from './classic';
import type { AntennaSizes } from './sizes';

/** Usuda: white pipes on a hexagon of wheels round a beige, stepped building. */
export function usuda({ diameter, axle = 35, overallHeight = 70 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const focal = diameter * 0.33;
  const cabin = 3.4;
  const vertex = overallHeight - axle - focal * 0.95 - cabin - 1;
  const mount = alidade({ track: 38, rail: 1.2, axle, bearing: 9.4, member: 1.7, isRound: true, feet: 6, wheels: 2, wheel: 1.2, waist: 0.66 });
  const { turning } = mount;
  const beige = { color: '#cfc7b4', rib: 0.3 };
  addCabin(turning, [0, 4.2, 0], [20, 6.4, 17], { ...beige, windows: 5 });
  addCabin(turning, [0, 10.8, 0], [15, 5.6, 14], { ...beige, windows: 3, hasDoor: false });
  addCabin(turning, [0, 16.6, 0], [10, 6.4, 11], { ...beige, windows: 2, hasDoor: false });
  addCabin(turning, [-13.5, 4.2, 5], [5.4, 3, 5], { color: '#e3e0d6', windows: 1 });
  turning.pipe(WHITE, [0, 22, 0], [0, axle - 5, 0], 2.6, { sides: 28 });
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 15, 96, { seam: 0.015 }), color: '#f3f4f2', hole: 2.2, sides: 120 },
    framework: { ribs: 48, bays: 8, hub: 7.4, depth: 6.2, rimDepth: 1.1, bar: 0.24 },
    focus: { legs: 3, foot: radius * 0.66, mirror: 6.5, mirrorHeight: focal * 0.95, leg: 1.5, kind: 'lattice', start: Math.PI / 2, bays: 16, cabin: { width: 4.4, height: cabin, isOpen: true } },
    cone: { width: 4.4, height: 0.5, top: 4.2 },
    hub: { width: 15, bearing: 9.4, girder: 0.9, depth: 5.6 },
    gear: { radius: 11.5, offsets: [-3.2, 3.2], width: 1, sweep: Math.PI * 0.98, spokes: 8, counterweight: { width: 7, height: 3.4, depth: 9, drop: 8.4 } },
    axle, mount,
  });
}

/** Two 65 m class antennas of one plan: a square of girders on wheels, a lift shaft on one side, four legs over the dish. */
interface LiftSideDish extends AntennaSizes {
  mirrorColor: string;
  hole: number;
  extras?: Parameters<typeof classicDish>[0]['extras'];
  cone: Parameters<typeof classicDish>[0]['cone'];
}
function liftSideDish({ diameter, focal = diameter * 0.32, track = 42, axle = 36, subreflector = 6.5, mirrorColor, hole, cone, extras }: LiftSideDish): SteerableModel {
  const radius = diameter / 2;
  const mount = alidade({ track, rail: 1, axle, bearing: 9.2, member: 1.55, wheels: 4, wheel: 1, waist: 0.6, stairs: -1 });
  const { turning } = mount;
  turning.prism(sheeted('#cfd2d1', { width: 2.4, height: 3 }), rectangle(3.4, 4.6, [16.4, 0]), 3.2, axle + 1.5, OFF_WHITE);
  turning.deck(GALVANISED, WHITE, rectangle(5, 5, [12.6, 0]), axle - 1.8);
  addCabin(turning, [3, 3.6, 7.5], [13, 4, 6], { windows: 4 });
  addCabin(turning, [-4, 3.6, -8], [9, 3.4, 5], { windows: 2 });
  return classicDish({
    bowl: { radius, focal, vertex: 9.5 },
    mirror: { panels: { edges: Array.from({ length: 14 }, (_, k) => hole + 0.2 + ((radius - hole - 0.2) * (k + 1)) / 14), counts: [24, 24, 48, 48, 48, 48, 96, 96, 96, 96, 96, 96, 96, 96], seam: 0.02 }, color: mirrorColor, hole, sides: 120 },
    framework: { ribs: 48, bays: 8, hub: 7.5, depth: 6.8, rimDepth: 1.4, bar: 0.24 },
    focus: { legs: 4, foot: radius * 0.78, mirror: subreflector, mirrorHeight: focal - 1.2, leg: 1.7, kind: 'flat-lattice', bays: 22, cabin: { width: 5.2, height: 3.8, isOpen: true } },
    cone,
    hub: { width: 15.5, bearing: 9.2, girder: 0.9, depth: 6.2 },
    gear: { radius: 13, offsets: [0], width: 1.4, sweep: Math.PI * 0.9, spokes: 8, counterweight: { width: 12, height: 3.6, depth: 6, drop: 6 } },
    axle, mount, extras,
  });
}

/** Sardinia: a round room for the receivers, nearly eight metres wide, stands in the dish. */
export const sardinia = ({ focal = 21.1, track = 40, subreflector = 7.9, ...sizes }: AntennaSizes): SteerableModel => liftSideDish({
  ...sizes, focal, track, subreflector, mirrorColor: '#e6e3da', hole: 3.7,
  cone: { width: 7.8, height: 5.4, top: 7.8, surface: sheeted('#eceeec', { width: 1.6, height: 2.8 }) },
  extras: (kit, { vertex }) => {
    kit.railing(WHITE, polygon(20, 3.7).map(([x, z]) => [x, vertex + 5.4, z]), { isClosed: true });
    kit.ladder(painted('#cfd3d3'), [0, vertex + 0.6, 4], [0, vertex + 5.6, 4], [0, 0, 1]);
  },
});

/** Tianma near Shanghai: 1008 white panels in 14 rings, receivers side by side in the middle. */
export const tianma = ({ focal = 20.8, ...sizes }: AntennaSizes): SteerableModel => liftSideDish({
  ...sizes, focal, mirrorColor: '#f3f3f0', hole: 2.4,
  cone: { width: 4.8, height: 2.4, top: 4.4 },
  extras: (kit, { vertex }) => {
    kit.pipe(WHITE, [0.9, vertex + 2.4, 0], [0.9, vertex + 6.2, 0], 0.7, { endRadius: 1.15, sides: 24, isCapped: true });
    for (const [x, , z] of ring(4, 1.5, 0, Math.PI / 3)) kit.pipe(LIGHT_GREY, [x - 0.4, vertex + 2.4, z], [x - 0.4, vertex + 3.8, z], 0.3, { endRadius: 0.5, sides: 14, isCapped: true });
  },
});

/** Jiamusi: a frame of thick crossed pipes on a ring of rail. */
export function jiamusi({ diameter, axle = 35 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const focal = diameter * 0.32;
  const mount = alidade({ track: 40, rail: 1, axle, bearing: 9.4, member: 1.8, isRound: true, wheels: 4, wheel: 1, waist: 0.52 });
  addCabin(mount.turning, [0, 3.8, 4], [16, 5, 9], { windows: 5 });
  addCabin(mount.turning, [0, 3.8, -7], [10, 4, 6], { windows: 3 });
  return classicDish({
    bowl: { radius, focal, vertex: 10 },
    mirror: { panels: panelRings(radius, 16, 96, { seam: 0.018 }), hole: 2.3, sides: 120 },
    framework: { ribs: 48, bays: 8, hub: 7.4, depth: 7, rimDepth: 1.4, bar: 0.25 },
    focus: { legs: 4, foot: radius * 0.7, mirror: 6.5, mirrorHeight: focal * 0.94, leg: 1.6, kind: 'lattice', bays: 18, cabin: { width: 4.6, height: 3.4, isOpen: true } },
    cone: { width: 4.6, height: 2, top: 4.4 },
    hub: { width: 15.4, bearing: 9.4, girder: 0.9, depth: 6.4 },
    gear: { radius: 13, offsets: [0], width: 1.5, sweep: Math.PI * 0.92, spokes: 8, counterweight: { width: 11, height: 3.8, depth: 7, drop: 7 } },
    axle, mount,
  });
}

/** Sunshades in long bulging strips, which give the rim its scalloped edge. */
function addScallopedBack(kit: Kit, bowl: Bowl, { strips, hub, depth, rimDepth }: { strips: number; hub: number; depth: number; rimDepth: number }): void {
  const shade = sheeted('#e4e3dc', { width: 60, height: 3.6, seam: 0.05, dirt: 0.35 });
  const step = (2 * Math.PI) / strips;
  const outer = bowl.radius * 1.012;
  for (let k = 0; k < strips; k++) {
    kit.sheet(shade, (u, v) => {
      const r = hub + (outer - hub) * v;
      const bulge = (1 - (2 * u - 1) ** 2) * step * r * 0.2;
      const angle = (k + 1 - u) * step;
      const under = surfaceAt(bowl, r) - 0.3 - rimDepth - (depth - rimDepth) * (1 - v) ** 0.9;
      return [Math.cos(angle) * (r + bulge * 0.45), under - bulge * 0.7, Math.sin(angle) * (r + bulge * 0.45)];
    }, 8, 10, (u, v) => [(k + u) * 1.4, v * (outer - hub)]);
    // From the lower edge of each strip up to the rim of the mirror
    kit.sheet(shade, (u, v) => {
      const bulge = (1 - (2 * u - 1) ** 2) * step * outer * 0.2;
      const angle = (k + 1 - u) * step;
      const [low, high] = [surfaceAt(bowl, outer) - 0.3 - rimDepth - bulge * 0.7, surfaceAt(bowl, bowl.radius) + 0.02];
      const r = (outer + bulge * 0.45) * (1 - v) + (bowl.radius + bulge * 0.3) * v;
      return [Math.cos(angle) * r, low + (high - low) * v, Math.sin(angle) * r];
    }, 8, 3, (u, v) => [(k + u) * 1.4, v]);
  }
}

/** Misasa: a closed back with scalloped sunshades, on a tall round base of concrete. */
export function misasa({ diameter, overallHeight = 69, axle = 30.5, subreflector = 5 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const focal = diameter * 0.32;
  const cabin = 3.4;
  const mirrorHeight = focal * 0.95;
  const vertex = overallHeight - axle - mirrorHeight - cabin - 0.9;
  const base = 4.4;
  const mount = alidade({ track: 25, rail: base + 0.4, axle, bearing: 8.2, member: 1.7, isRound: true, wheels: 3, wheel: 1, waist: 0.56 });
  const { fixed, turning } = mount;
  fixed.shell(CONCRETE, [[14.4, -1.5], [14.4, base], [0, base]], { sides: 72 });
  fixed.railing(WHITE, polygon(40, 14.2).map(([x, z]) => [x, base, z]), { isClosed: true });
  fixed.stair(GALVANISED, WHITE, [15.2, 0, 5], [15.2, base, -1], 1.1);
  fixed.door(painted('#8f999c'), OFF_WHITE, [0, 0, 14.38], [0, 0, 1], 2.4, 2.8);
  const beige = { color: '#cdc6b6', rib: 0.3 };
  addCabin(turning, [0, base + 2.6, 0], [15, 4.6, 14], { ...beige, windows: 4 });
  addCabin(turning, [0, base + 7.2, 0], [13, 4.4, 12], { ...beige, windows: 3, hasDoor: false });
  turning.pipe(WHITE, [0, base + 11.6, 0], [0, axle - 4.5, 0], 2.4, { sides: 28 });
  const hub = 9.4;
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 14, 90, { seam: 0.012 }), color: '#f4f5f3', hole: 1.9, sides: 120 },
    // Only the rim's framework can be seen, through the gaps of the sunshades
    framework: { ribs: 30, bays: 2, hub: radius * 0.8, depth: 1.6, rimDepth: 0.9, bar: 0.16, isBraced: false },
    focus: { legs: 3, foot: radius * 0.72, mirror: subreflector, mirrorHeight, leg: 1.5, kind: 'lattice', start: -Math.PI / 2, bays: 16, cabin: { width: 3.6, height: cabin, isOpen: true } },
    cone: { width: 3.6, height: 0.6, top: 3.5 },
    gear: { radius: 10.5, offsets: [-4.2, 4.2], width: 1.1, sweep: Math.PI * 0.98, spokes: 7, counterweight: { width: 10, height: 3.4, depth: 6, drop: 6.6 } },
    axle, mount,
    extras: (kit, bowl) => {
      addScallopedBack(kit, bowl, { strips: 30, hub, depth: 6, rimDepth: 1.5 });
      // A drum between the axle and the dish
      const drum = sheeted('#e8e8e3', { width: 3.2, height: 2.8 });
      kit.shell(drum, [[4.4, 2.2], [7.4, 4.2], [hub, vertex - 6], [hub, vertex - 5.4]], { sides: 40 });
      kit.disc(LIGHT_GREY, [0, 2.2, 0], [0, -1, 0], 4.4, 32);
      for (const side of [-1, 1]) {
        kit.bar(WHITE, [side * 8.2, 0, 0], [side * 5.8, 5, 0], 2, 3.4, { up: [0, 0, 1] });
        kit.pipe(LIGHT_GREY, [side * 6.6, 0, 0], [side * 9.6, 0, 0], 1.3, { sides: 24, isCapped: true });
      }
      kit.pipe(WHITE, [-7, 0, 0], [7, 0, 0], 1, { sides: 20 });
    },
  });
}

/** Nobeyama: insulated panels close the back; the splayed frame has a small building in it. */
export function nobeyama({ diameter }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const [axle, focal, vertex] = [23.5, diameter * 0.35, 7.6];
  const mount = alidade({ track: 25, rail: 0.9, axle, bearing: 7, member: 1.3, wheels: 3, wheel: 0.9, waist: 0.55 });
  addCabin(mount.turning, [0, 3.2, 1.5], [13, 5.4, 11], { color: '#dfdfd8', windows: 4 });
  addCabin(mount.turning, [0, 13.6, 0], [8, 3.6, 8], { windows: 2 });
  const skin = sheeted('#e3e3de', { width: 2.6, height: 2.4, seam: 0.03, dirt: 0.4 });
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius, 12, 80, { seam: 0.01 }), color: '#eff0ee', hole: 1.6, sides: 120 },
    framework: { ribs: 40, bays: 7, hub: 6, depth: 6, rimDepth: 2, bar: 0.2, cladding: skin, isBraced: false },
    focus: { legs: 4, foot: radius * 0.72, mirror: 4, mirrorHeight: focal * 0.94, leg: 1.2, kind: 'lattice', bays: 16, cabin: { width: 3, height: 3, isOpen: true } },
    cone: { width: 3, height: 0.5, top: 2.9 },
    hub: { width: 12.4, bearing: 7, girder: 0.7, depth: 5.8 },
    gear: { radius: 9.4, offsets: [-2.4, 2.4], width: 0.9, sweep: Math.PI * 0.94, spokes: 7, counterweight: { width: 8, height: 3, depth: 5, drop: 5.4 } },
    axle, mount,
  });
}

/** Effelsberg: solid panels inside, a net outside, four lattice legs and shafts under both bearings. */
export function effelsberg({ diameter, focal = 30, subreflector = 6.5, axle = 50, track = 64, gearRadius = 28, overallHeight = 109 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const mirrorHeight = 32.055; // published distance of the second mirror from the dish
  const cabin = 6;
  const vertex = overallHeight - axle - mirrorHeight - cabin - 1;
  const mount = alidade({ track, rail: 1.4, axle, bearing: 19, member: 2.3, wheels: 4, wheel: 1.3, waist: 0.4, shaft: 2.6, bearingCabin: 5 });
  const { turning } = mount;
  addCabin(turning, [0, 5, 14], [16, 3.4, 7], { windows: 5 });
  addCabin(turning, [-9, 5, -13], [9, 3.2, 6], { windows: 3 });
  turning.deck(GALVANISED, WHITE, rectangle(12, 10), 20.3);
  addCabin(turning, [0, 20.4, 0], [7, 3, 6], { windows: 3 });
  return classicDish({
    bowl: { radius, focal, vertex },
    mirror: { panels: panelRings(radius * 0.85, 14, 120, { seam: 0.03 }), color: '#eceeec', solidTo: radius * 0.85, net: wireMesh('#d9dcdc', 0.0045, 0.014), sides: 144 },
    framework: { ribs: 48, bays: 9, hub: 9, depth: 13, rimDepth: 1.8, bar: 0.36 },
    focus: { legs: 4, foot: radius * 0.6, mirror: subreflector, mirrorHeight, leg: 2.7, kind: 'lattice', start: Math.PI / 4, bays: 16, cabin: { width: 6, height: cabin, sides: 12 } },
    cone: { width: 6.2, height: 3.6, top: 5.8 },
    hub: { width: 20, bearing: 19, girder: 1.3, depth: 12, clad: false },
    gear: { radius: gearRadius, offsets: [0], width: 2.2, sweep: Math.PI * 0.94, spokes: 10, hub: 3, counterweight: { width: 18, height: 5, depth: 12, drop: 21 } },
    axle, mount,
    extras: (kit, bowl) => {
      // Four big struts spread from each bearing to the ring that the framework rests on
      for (const side of [-1, 1]) for (const [x, z] of [[17, 17], [17, -17], [6, 24], [6, -24]]) {
        kit.bar(WHITE, [side * 18, 0, 0], [side * x, surfaceAt(bowl, 24) - 8.4, z], 1.1, 1.3);
        kit.bar(WHITE, [0, -gearRadius * 0.55, Math.sign(z) * gearRadius * 0.6], [side * x, surfaceAt(bowl, 24) - 8.4, z], 0.7);
      }
    },
  });
}

/** Parkes: a turret on a round, three-storey tower; the outer part of the dish is a net. */
export function parkes({ diameter, axle = 22, focal = 26, towerHeight = 10.7, dishHeight = 27.4, overallHeight = 58.6 }: AntennaSizes): SteerableModel {
  const radius = diameter / 2;
  const vertex = dishHeight - axle;
  const { fixed, turning } = newMount();
  const wall = sheeted('#c39a83', { width: 30, height: 3.4, seam: 0.05, roughness: 0.92, dirt: 0.8 });
  const r = 6.1;
  fixed.shell(CONCRETE, [[r + 0.5, -1.5], [r + 0.5, 0.4], [r, 0.4]], { sides: 48 });
  fixed.shell(wall, [[r, 0.4], [r, towerHeight - 0.5]], { sides: 48 });
  fixed.shell(OFF_WHITE, [[r, towerHeight - 0.5], [r + 1.5, towerHeight - 0.45], [r + 1.5, towerHeight], [r - 1, towerHeight]], { sides: 48 });
  addWindowRows(fixed, r, 16, [2.2, 5.6, 8.6], [1.35, 1.3], OFF_WHITE, k => k % 4 === 3);
  fixed.door(painted('#6d7c83'), OFF_WHITE, [0, 0.4, r - 0.02], [0, 0, 1], 1.6, 2.4);
  const rail = painted('#a8422f');
  fixed.railing(rail, polygon(24, r + 1.4).map(([x, z]) => [x, towerHeight, z]), { isClosed: true });
  turning.pipe(LIGHT_GREY, [0, towerHeight, 0], [0, towerHeight + 0.9, 0], r - 0.7, { sides: 40, isCapped: true });
  turning.shell(WHITE, [[r - 1.1, towerHeight + 0.9], [r - 1.5, towerHeight + 4.4], [r - 2.4, axle - 3.4], [0, axle - 3.4]], { sides: 40 });
  turning.shell(OFF_WHITE, [[r - 1.4, towerHeight + 4.3], [r + 0.3, towerHeight + 4.35], [r + 0.3, towerHeight + 4.5], [r - 1.5, towerHeight + 4.5]], { sides: 40 });
  turning.railing(rail, polygon(20, r + 0.2).map(([x, z]) => [x, towerHeight + 4.5, z]), { isClosed: true });
  addCabin(turning, [0, towerHeight + 4.5, 4], [5, 2.6, 3.2], { windows: 2 });
  for (const side of [-1, 1]) {
    turning.bar(WHITE, [side * 2.6, axle - 3.6, 0], [side * 3.6, axle, 0], 1.3, 3.4, { up: [0, 0, 1] });
    turning.pipe(LIGHT_GREY, [side * 2.7, axle, 0], [side * 4.7, axle, 0], 1, { sides: 24, isCapped: true });
  }
  return classicDish({
    bowl: { radius, focal, vertex },
    // Solid panels in the middle, perforated ones up to 45 m and a net beyond
    mirror: { panels: panelRings(8.5, 4, 40, { seam: 0.012 }), color: '#eef0ee', solidTo: 8.5, net: wireMesh('#cfd2cf', 0.0055, 0.0125), sides: 96 },
    framework: { ribs: 30, bays: 9, hub: 3.4, depth: 5.2, rimDepth: 0.9, bar: 0.2, steel: painted('#dcd8cb') },
    focus: { legs: 3, foot: radius * 0.5, mirror: 3, mirrorHeight: focal - 0.6, leg: 1.5, kind: 'lattice', start: Math.PI / 2, bays: 18, cabin: { width: 4.6, height: overallHeight - axle - vertex - focal, surface: sheeted('#f0f1ee', { width: 1.5, height: 2.4 }) } },
    hub: { width: 7.4, bearing: 3.6, girder: 0.7, depth: 4.2 },
    axle, mount: { fixed, turning },
    extras: kit => {
      // The weight that balances 1000 tonnes of dish hangs behind the turret
      for (const side of [-1, 1]) {
        kit.bar(WHITE, [side * 3.4, 0, 0], [side * 3.4, -3.6, 6.6], 0.9, 1.4);
        kit.bar(WHITE, [side * 3.2, vertex - 3, 3], [side * 3.4, -3.4, 6.4], 0.5);
      }
      kit.box(LIGHT_GREY, [0, -4.3, 7.4], [8.6, 3, 3]);
      ring(3, 0, 0).forEach((_, k) => kit.box(WHITE, [(k - 1) * 2.9, -4.3, 7.4], [0.25, 3.1, 3.1]));
    },
  });
}
