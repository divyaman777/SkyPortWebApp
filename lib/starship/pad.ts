/**
 * pad.ts
 *
 * Starbase's Pad 2 as the flight uses it: how the model of it
 * (scripts/build-starbase-pad.mjs) lies on the map, where its arms are at any
 * moment, and the land under its concrete.
 *
 * Pad axes: metres, x to the east, y up, z to the south, from the ground in the
 * middle of the launch mount.
 */

import * as THREE from 'three';
import { inPolygon, distanceToPolygon, type Line } from './polygon';
import type { FlightEvent } from './flight';

const radians = THREE.MathUtils.degToRad;

/** Turns the model's axes into those of the map: its x axis points to azimuth 114.56°. */
export const PAD_TURN = radians(-24.56);

/** The engines of a booster on the mount stand this high above the ground, metres. */
export const STANDS_AT = 11.6;
/** The two ends of the flame trench: directions on pad axes, and how far from the middle the fire comes out. */
export const TRENCH = { heading: radians(9.25) - PAD_TURN, reach: 40, floor: -7.8, halfWidth: 9.1 };

export function trenchEnd(side: 1 | -1, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.cos(TRENCH.heading) * side, 0, Math.sin(TRENCH.heading) * side);
}

// ─── What moves ──────────────────────────────────────────────

/** The tower's own axes in the model's: x along its southern face, y to the north. */
const TOWER = { x: -16.7, north: 17.8, turn: radians(-7.5) };
const onTower = (x: number, north: number): THREE.Vector3 => {
  const [cos, sin] = [Math.cos(TOWER.turn), Math.sin(TOWER.turn)];
  return new THREE.Vector3(TOWER.x + x * cos - north * sin, 0, -(TOWER.north + x * sin + north * cos));
};

const TOWER_ROOF = 149.5;
/** On pad axes: the corner of the tower's roof that is nearest to the rocket. */
export function onTowerTop(): THREE.Vector3 {
  const corner = onTower(5.6, 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), PAD_TURN);
  return corner.setY(TOWER_ROOF);
}

/** On model axes; angles as `rotation.y`, 0 = along the model's x axis. */
export const CATCHING_ARMS = {
  post: onTower(8.3, -1.5),
  /** How the northern arm lies in the file. */
  drawnAt: radians(-3.5),
  open: { north: radians(-3.5), south: radians(-100.5) },
  /** Both point at the middle of the mount. */
  closed: radians(-60.3),
  /** The rails, as the file has them, and where they hold a vehicle by its pins. */
  railsDrawnAt: 130.3,
  railsAt: 105,
};
export const HOSE_ARM = { hinge: onTower(-8.55, -3.09), swing: radians(-68) };

const smooth = (time: number, from: number, to: number): number => THREE.MathUtils.smoothstep(time, from, to);

export interface PadState {
  /** 0 = open, 1 = closed around a vehicle. */
  grip: number;
  /** Metres below where the carriage waits during a launch. */
  lowered: number;
  /** 0 = at the ship, 1 = swung back. */
  hose: number;
}

type Times = Record<FlightEvent, number>;
const CLOSING_SECONDS = 5.5;
const DAY_PART = 40_000; // seconds: any moment between the two catches

/** SpaceX gives no times for its arms; they move here as in its videos. */
export function padAt(time: number, times: Times, out: PadState): PadState {
  const isBoosterDay = time < DAY_PART;
  const caught = isBoosterDay ? times.boosterCatch : times.shipCatch;
  out.grip = smooth(time, caught - CLOSING_SECONDS, caught - 0.3);
  out.lowered = (CATCHING_ARMS.railsDrawnAt - CATCHING_ARMS.railsAt) * (isBoosterDay ? smooth(time, 60, 300) : 1);
  out.hose = smooth(time, -1.5, 3.5);
  return out;
}

// ─── The land around it ──────────────────────────────────────

export interface PadEdges { outline: Line; holes: Line[] }

const onMap = (line: Line): Line => line.map(([x, z]) => {
  const [cos, sin] = [Math.cos(PAD_TURN), Math.sin(PAD_TURN)];
  return [x * cos + z * sin, -x * sin + z * cos];
});

/** The edges of the concrete on pad axes [x, z]. */
export const edgesOnMap = ({ outline, holes }: PadEdges): PadEdges => ({ outline: onMap(outline), holes: holes.map(onMap) });

const SLAB = 0.5; // metres that the land keeps below the concrete
const BANK = 14; // metres over which the land outside rises to it
const PIT = -14;

/** The measured land was scanned before this pad was built: what its height is now, relative to the concrete. */
export function landHeight({ outline, holes }: PadEdges, x: number, z: number, scanned: number): number {
  if (!inPolygon(outline, x, z)) {
    const share = THREE.MathUtils.smoothstep(distanceToPolygon(outline, x, z), 0, BANK);
    return THREE.MathUtils.lerp(-0.08, scanned, share);
  }
  return holes.some(hole => inPolygon(hole, x, z) && distanceToPolygon(hole, x, z) > 0.4) ? PIT : -SLAB;
}

/** East and north of a place that is described from another origin, metres. */
export function offsetFrom(origin: { lat: number; lon: number }, place: { lat: number; lon: number }): { east: number; north: number } {
  const [a, flattening] = [6_378_137, 1 / 298.257];
  const e2 = flattening * (2 - flattening);
  const sin = Math.sin(radians(origin.lat));
  const bend = 1 - e2 * sin * sin;
  return {
    east: radians(place.lon - origin.lon) * (a / Math.sqrt(bend)) * Math.cos(radians(origin.lat)),
    north: radians(place.lat - origin.lat) * ((a * (1 - e2)) / bend ** 1.5),
  };
}
