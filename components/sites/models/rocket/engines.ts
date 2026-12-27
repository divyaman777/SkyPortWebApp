/**
 * Rocket engines as seen from under a rocket: a bell with its true exit
 * diameter (lib/sites/rocket-engines.ts), the chamber above it and the largest
 * pumps and pipes around that.
 */

import * as THREE from 'three';
import { ENGINES, type EngineGroup, type EngineName, type EngineSpec } from '@/lib/sites/rocket-engines';
import { around, spread, type Kit, type Point, type Profile } from './kit';

/** Radius along a bell from exit (0) to throat (1): the parabola of a thrust-optimised nozzle. */
function bellContour(exit: number, throat: number, length: number, steps: number): [number, number][] {
  const [opening, closing] = [Math.tan((33 * Math.PI) / 180), Math.tan((9 * Math.PI) / 180)];
  // Where the tangents at the throat and at the exit meet
  const bend = (exit - throat - closing * length) / (opening - closing);
  const [br, by] = [throat + opening * bend, length - bend];
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
    return [a * exit + b * br + c * throat, b * by + c * length] as [number, number];
  });
}

const radiusAt = (contour: Profile, height: number): number => {
  const k = Math.max(1, contour.findIndex(([, y]) => y >= height));
  const [[r0, y0], [r1, y1]] = [contour[k - 1], contour[k]];
  return r0 + ((r1 - r0) * (height - y0)) / (y1 - y0 || 1);
};

/** One bell with its chamber, exit at the origin, pointing down. */
function addBell(kit: Kit, spec: EngineSpec, segments: number): void {
  const exit = spec.exit / 2;
  const throat = exit / Math.sqrt(spec.ratio);
  const wall = Math.max(0.006, exit * 0.014);
  const contour = bellContour(exit, throat, spec.bell, segments > 24 ? 12 : 8);
  const chamber = throat * 1.75;
  const top = spec.bell + throat * 2.2 + chamber * 2.2;
  const outside: Profile = [
    [exit, 0], [exit + wall * 1.8, 0], [exit + wall * 1.8, exit * 0.045], ...contour.filter(([, y]) => y > exit * 0.05).map(([r, y]) => [r + wall, y] as const),
    [throat + wall * 2, spec.bell + throat * 0.4], [chamber + wall * 2, spec.bell + throat * 2.2], [chamber + wall * 2, top], [chamber * 0.8, top + chamber * 0.35], [0, top + chamber * 0.45],
  ];
  kit.revolve('bell', spec.colour, outside, { segments, tint: height => 0.72 + 0.28 * Math.min(1, height / spec.bell) });
  // Inside: soot-dark towards the throat, where no light gets
  const inside: Profile = [...contour].reverse();
  kit.revolve('bell', spec.inside ?? '#6d6660', [[0, spec.bell], ...inside], { segments, tint: height => 0.62 * (1 - height / spec.bell) ** 1.5 + 0.05 });
  for (const share of spec.bands ?? []) {
    const [y, r] = [spec.bell * share, radiusAt(contour, spec.bell * share) + wall];
    kit.revolve('metal', spec.bandColour ?? spec.colour, [[r, y - exit * 0.02], [r + exit * 0.045, y - exit * 0.014], [r + exit * 0.045, y + exit * 0.014], [r, y + exit * 0.02]], { segments });
  }
  if (spec.manifold) {
    const y = spec.bell * spec.manifold;
    const [r, pipe] = [radiusAt(contour, y) + wall, exit * 0.075];
    kit.revolve('metal', spec.bandColour ?? spec.colour, Array.from({ length: 7 }, (_, k) => {
      const angle = -Math.PI / 2 + (k * Math.PI) / 6;
      return [r + pipe * 0.4 + Math.cos(angle) * pipe, y + Math.sin(angle) * pipe] as const;
    }), { segments });
  }
}

/** Pumps, the pipes that feed the chamber and the rods that swing the engine. */
function addMachinery(kit: Kit, spec: EngineSpec): void {
  const exit = spec.exit / 2;
  const throat = exit / Math.sqrt(spec.ratio);
  const chamber = throat * 1.75;
  const [low, high] = [spec.bell + throat * 2.4, spec.bell + throat * 2.2 + chamber * 2.2];
  const beside = chamber * 2.5;
  const pump = chamber * 0.95;
  kit.revolve('metal', '#a3a5a6', [[0, high + chamber * 0.4], [chamber * 0.9, high + chamber * 0.4], [chamber * 0.9, high + chamber * 0.9], [chamber * 0.5, high + chamber * 1.3], [chamber * 0.5, high + chamber * 3]], { segments: 16 });
  kit.at(around(beside, 40), 40, () => {
    kit.revolve('metal', '#8d8f91', [[0, low - pump * 1.4], [pump * 0.7, low - pump * 1.4], [pump, low - pump * 0.8], [pump, low + pump * 0.6], [pump * 0.62, low + pump * 0.8], [pump * 0.62, low + pump * 1.9], [pump * 0.9, low + pump * 2.1], [pump * 0.9, low + pump * 2.7], [0, low + pump * 2.8]], { segments: 16 });
  });
  const spot = (r: number, heading: number, y: number): Point => around(r, heading, y);
  kit.pipe('metal', '#9a9a98', [spot(beside, 40, low + pump * 2.6), spot(beside * 0.8, 30, high + chamber), spot(chamber * 0.4, 20, high + chamber * 1.1)], pump * 0.36);
  kit.pipe('metal', '#8a857e', [spot(beside * 1.05, 44, low - pump), spot(beside, 90, low - pump * 1.5), spot(chamber * 1.05, 130, spec.bell + throat)], pump * 0.28);
  for (const heading of [160, 250]) {
    kit.tube('metal', '#b9bcbe', spot(chamber * 1.1, heading, low), spot(beside * 1.3, heading, high + chamber * 2.6), pump * 0.2, pump * 0.2, 8);
  }
}

/** The turbine's exhaust ends beside the bell, on the side of the middle engine. */
function addExhaust(kit: Kit, spec: EngineSpec): void {
  const exit = spec.exit / 2;
  const throat = exit / Math.sqrt(spec.ratio);
  const spot = (r: number, heading: number, y: number): Point => around(r, heading, y);
  const [beside, low, pump] = [throat * 4.4, spec.bell + throat * 2.4, throat * 1.66];
  kit.pipe('metal', '#5b524a', [spot(beside, 150, low), spot(exit * 0.8, 150, spec.bell * 0.72), spot(exit * 1.1, 150, spec.bell * 0.3)], pump * 0.42);
}

const engineAt = (kit: Kit, name: EngineName, place: Point, heading: number, segments: number, tilt: number, isOpen: boolean): void => {
  const spec: EngineSpec = ENGINES[name];
  kit.at(place, heading, () => {
    kit.within(new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(tilt)), () => {
      if (!spec.chambers) {
        addBell(kit, spec, segments);
        if (spec.exhaust) addExhaust(kit, spec);
        if (isOpen) addMachinery(kit, spec);
        return;
      }
      // Several chambers fed by one pump, such as the RD-107
      for (const side of spread(spec.chambers.count, spec.chambers.start)) kit.at(around(spec.chambers.radius, side), side, () => addBell(kit, spec, segments));
      const top = spec.bell + spec.exit * 0.9;
      kit.revolve('metal', '#8d8f91', [[0, spec.bell * 0.9], [spec.exit * 0.28, spec.bell * 0.9], [spec.exit * 0.32, top], [spec.exit * 0.2, top + spec.exit * 0.6]], { segments: 20 });
      for (const side of spread(spec.chambers.count, spec.chambers.start)) {
        kit.pipe('metal', '#9a9a98', [around(0, side, top + 0.05), around(spec.chambers.radius * 0.6, side, top + spec.exit * 0.3), around(spec.chambers.radius, side, top)], spec.exit * 0.08);
      }
    });
  });
};

/** All engines of a stage, their exits at `height`. `isOpen` shows what is above the bells, for stages without a heat shield. */
export function addEngines(kit: Kit, groups: readonly EngineGroup[], height: number, isOpen = false): void {
  const total = groups.reduce((sum, { count }) => sum + count, 0);
  const most = total > 20 ? 22 : total > 5 ? 32 : 44;
  for (const { engine, count, radius = 0, start = 0, drop = 0, tilt = 0 } of groups) {
    const { exit } = ENGINES[engine];
    const segments = Math.min(most, exit < 0.4 ? 14 : exit < 0.8 ? 24 : most);
    for (const heading of spread(count, start)) engineAt(kit, engine, around(radius, heading, height - drop), heading, segments, tilt, isOpen);
  }
}
