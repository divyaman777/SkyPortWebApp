/**
 * director.ts
 *
 * Where the camera is at any film time and what it looks at. Everything is in
 * metres on pad axes (flight.ts), in double precision. The rocket, the Sun and
 * the ground are where they were on the days of the flight.
 */

import * as THREE from 'three';
import { ease, lerp } from '../ride/curves';
import { newVehicleState, type Flight, type VehicleState } from './flight';
import { momentAt, type FilmMoment, type TakeId } from './film';
import { heightAt, PadOnGlobe, upAt } from './globe';
import { onTowerTop } from './pad';

/** Who holds the camera: the film, or one of three places the visitor can choose. */
export type CameraChoice = 'director' | 'chase' | 'onboard' | 'tower';

/** How the visitor has turned the view: radians around the subject, and closer or farther. */
export interface Look { yaw: number; pitch: number; zoom: number }
export const newLook = (): Look => ({ yaw: 0, pitch: 0, zoom: 1 });

interface View {
  eye: THREE.Vector3;
  target: THREE.Vector3;
  /** Degrees from bottom to top on a wide screen. */
  fov: number;
  up?: THREE.Vector3;
  /** How much of a narrow screen's missing width is made up for by a wider lens, 0 to 1. */
  widen?: number;
  /** 1 = the subject stands on the right of a wide screen. */
  aside?: number;
}

export interface Shot extends FilmMoment {
  film: number;
  date: Date;
  eye: THREE.Vector3;
  target: THREE.Vector3;
  turn: THREE.Quaternion;
  fov: number;
  booster: VehicleState;
  ship: VehicleState;
  /** Metres above the ground. */
  boosterHeight: number;
  shipHeight: number;
  isStacked: boolean;
  /** Seen from near the ground: then the site itself is drawn, otherwise the globe. */
  isOnSite: boolean;
  /** Pad axes on the Earth's. */
  padTurn: THREE.Quaternion;
  /** Unit vector to the Sun, on pad axes. */
  sun: THREE.Vector3;
}

export const STACK_MIDDLE = 62;
export const BOOSTER_MIDDLE = 36;
export const SHIP_MIDDLE = 26;

/** What the camera moves are worked out from. */
export interface Scene extends FilmMoment {
  film: number;
  date: Date;
  booster: VehicleState;
  ship: VehicleState;
  padTurn: THREE.Quaternion;
  sun: THREE.Vector3;
}
/** A camera, however its place was found. */
export type Pose = Pick<Shot, 'eye' | 'target' | 'turn' | 'fov'>;

const radians = THREE.MathUtils.degToRad;
const vector = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const degreesBetween = (a: THREE.Vector3, b: THREE.Vector3): number => THREE.MathUtils.radToDeg(a.angleTo(b));

/** Seen from a compass direction, `distance` away along the ground. */
export const from = (azimuth: number, distance: number, height: number): THREE.Vector3 =>
  vector(Math.sin(radians(azimuth)) * distance, height, -Math.cos(radians(azimuth)) * distance);

export const middleOf = ({ base, axis }: VehicleState, up: number): THREE.Vector3 => base.clone().addScaledVector(axis, up);

/** Ahead, up and to the right of something that flies. */
export function directionsOf({ base, speed }: VehicleState): { ahead: THREE.Vector3; up: THREE.Vector3; right: THREE.Vector3 } {
  const up = upAt(base);
  const ahead = speed.clone().addScaledVector(up, -speed.dot(up));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, 0);
  ahead.normalize();
  return { ahead, up, right: ahead.clone().cross(up) };
}

/** Beside something that flies: metres ahead, up and to the right of `target`. */
function beside(vehicle: VehicleState, target: THREE.Vector3, [ahead, up, right]: readonly [number, number, number], fov: number, widen?: number): View {
  const way = directionsOf(vehicle);
  const eye = target.clone().addScaledVector(way.ahead, ahead).addScaledVector(way.up, up).addScaledVector(way.right, right);
  return { eye, target, fov, up: way.up, widen };
}

const mix3 = (a: readonly [number, number, number], b: readonly [number, number, number], k: number) =>
  [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)] as const;

/** A person's hand on a long lens. */
const tremble = (time: number, size: number): THREE.Vector3 =>
  vector(Math.sin(time * 1.9) + Math.sin(time * 4.3) * 0.4, Math.sin(time * 2.3 + 1) + Math.sin(time * 5.1) * 0.35, Math.sin(time * 1.6 + 2)).multiplyScalar(size);

const calm = (share: number) => ease(share, -0.15, 1.15);

const MOVES: Record<TakeId, (scene: Scene) => View> = {
  stack: ({ share }) => ({ eye: from(lerp(196, 214, calm(share)), lerp(330, 285, calm(share)), lerp(42, 92, calm(share))), target: vector(-6, lerp(70, 76, share), -6), fov: 36, widen: 0.35 }),
  // Square to the trench, so that the steam goes past the camera on both sides
  water: ({ share }) => ({ eye: from(lerp(178, 187, calm(share)), lerp(262, 236, calm(share)), lerp(7, 12, share)), target: vector(0, lerp(34, 42, share), 0), fov: 32, widen: 0.4 }),
  // From a drone, with the Sun from the side: how SpaceX films it
  ignition: ({ share, booster }) => ({ eye: from(lerp(188, 177, calm(share)), lerp(900, 830, calm(share)), lerp(128, 172, calm(share))), target: vector(0, 88 + Math.max(0, booster.base.y - 12) * 0.5, 0), fov: 25, widen: 0.6 }),
  // Hung out in front of the tower's roof, as the cameras there are: the rocket comes up out of its own fire
  'past-the-tower': ({ booster }) => {
    const eye = onTowerTop();
    eye.lerp(vector(0, eye.y, 0), OVER_THE_EDGE);
    // Aimed as far behind the rocket as the camera is in front of it, or it would whip round when the engines rush by
    return { eye, target: vector(-eye.x, booster.base.y + 6, -eye.z), fov: 74 };
  },
  above: ({ share, booster }) => {
    const target = middleOf(booster, STACK_MIDDLE);
    return { eye: target.clone().add(from(lerp(214, 232, share), lerp(300, 380, share), lerp(120, 210, share))), target: target.clone().add(vector(0, -34, 0)), fov: 38, widen: 0.3 };
  },
  // First all of it, from the pad in its cloud up to the rocket; then the long lens goes in on the rocket
  away: ({ inside, booster }) => {
    const eye = from(226, 2700, 90);
    const [rocket, pad] = [middleOf(booster, 30), vector(0, 40, 0)];
    const closer = ease(inside, 3.2, 8.2);
    const all = degreesBetween(rocket.clone().sub(eye), pad.clone().sub(eye)) * 1.36;
    const target = pad.lerp(rocket, lerp(0.52, 1, closer)).add(tremble(inside, 0.7 * closer));
    return { eye, target, fov: Math.exp(lerp(Math.log(all), Math.log(7.2), closer)), widen: 0.2 };
  },
  'max-q': ({ share, booster }) => beside(booster, middleOf(booster, lerp(48, 30, share)), mix3([-70, 34, 185], [-140, 74, 170], calm(share)), 40),
  cutoff: ({ share, booster }) => beside(booster, middleOf(booster, lerp(52, 62, share)), mix3([-96, 20, 150], [-20, 30, 118], calm(share)), 40, 0.95),
  'hot-staging': ({ share, booster, mission }) => {
    const middle = middleOf(booster, 72);
    return beside(booster, middle.addScaledVector(directionsOf(booster).ahead, lerp(0, 6, share)), mix3([6, 14, 74], [-34, 26, 98], ease(mission, 140.5, 147)), 44, 1);
  },
  'turn-back': ({ share, booster }) => beside(booster, middleOf(booster, lerp(48, 34, share)), mix3([-104, 34, 92], [-128, 48, 104], calm(share)), 46),
  fall: ({ share, booster }) => beside(booster, middleOf(booster, 34), mix3([-52, 92, -72], [-28, 104, -84], calm(share)), 46),
  // From an aircraft that comes down with it, so that the land shows how high it is
  'landing-burn': ({ share, inside, booster }) => {
    const target = middleOf(booster, lerp(22, 8, share)).add(tremble(inside, 0.12));
    return { eye: target.clone().add(from(lerp(196, 158, calm(share)), lerp(150, 205, share), lerp(64, 104, calm(share)))), target, fov: 42, widen: 0.3 };
  },
  approach: ({ share, booster }) => ({ eye: from(238, 330, 88), target: middleOf(booster, 22).lerp(vector(0, 108, 0), ease(share, 0.35, 1) * 0.55), fov: 48, widen: 0.4 }),
  // From the west: the wind takes the steam away to the other side
  caught: ({ share }) => ({ eye: from(lerp(264, 290, calm(share)), lerp(212, 178, calm(share)), lerp(98, 108, share)), target: vector(-4, lerp(88, 82, share), -4), fov: 42, widen: 0.35 }),
  orbit: ({ share, ship }) => beside(ship, middleOf(ship, SHIP_MIDDLE - 6), mix3([-66, 20, 66], [-24, 26, 78], calm(share)), 42),
  insertion: ({ share, ship, sun }) => onSunnySide(ship, sun, mix3([-46, 16, 74], [-62, 22, 66], calm(share)), 44),
  satellites: ({ share, ship }) => {
    // The slot looks away from the tiles
    const lee = vector(-1, 0, 0).applyQuaternion(ship.turn);
    const across = ship.axis.clone().cross(lee);
    // From down the row of satellites: each comes towards the camera and passes it
    const target = middleOf(ship, 27).addScaledVector(lee, 12);
    const eye = target.clone().addScaledVector(lee, lerp(74, 92, calm(share))).addScaledVector(ship.axis, lerp(26, 18, calm(share))).addScaledVector(across, lerp(15, 27, calm(share)));
    return { eye, target, fov: 40, up: upAt(ship.base) };
  },
  around: ({ share, ship }) => beside(ship, middleOf(ship, SHIP_MIDDLE), mix3([-120, 34, 40], [-92, 44, 96], calm(share)), 50),
  deorbit: ({ share, ship, sun }) => onSunnySide(ship, sun, mix3([54, 14, 66], [38, 22, 74], calm(share)), 44),
  plasma: ({ share, ship }) => beside(ship, middleOf(ship, SHIP_MIDDLE), mix3([58, 6, 84], [92, 2, 52], calm(share)), 46),
  flap: ({ share, ship }) => {
    const lee = vector(-1, 0, 0).applyQuaternion(ship.turn);
    const across = vector(0, 0, 1).applyQuaternion(ship.turn);
    const eye = middleOf(ship, lerp(28, 25, share)).addScaledVector(lee, 8.5).addScaledVector(across, 15);
    return { eye, target: middleOf(ship, 1).addScaledVector(across, 7), fov: 58, up: lee };
  },
  'belly-flop': ({ share, ship }) => ({ eye: middleOf(ship, SHIP_MIDDLE).add(from(lerp(228, 208, share), 92, lerp(44, 30, share))), target: middleOf(ship, SHIP_MIDDLE), fov: 44 }),
  'landing-flip': ({ share, inside, ship }) => {
    const target = middleOf(ship, lerp(20, 10, share)).add(tremble(inside, 0.12));
    return { eye: target.clone().add(from(lerp(250, 216, calm(share)), lerp(112, 158, share), lerp(46, 66, calm(share)))), target, fov: 42, widen: 0.3 };
  },
  home: ({ share, ship }) => ({ eye: from(lerp(222, 232, share), lerp(215, 178, calm(share)), lerp(98, 116, share)), target: middleOf(ship, 20).lerp(vector(-3, 97, -3), ease(share, 0.3, 0.9)), fov: 46, widen: 0.35 }),
  end: ({ share }) => ({ aside: calm(share), eye: from(lerp(232, 206, calm(share)), lerp(196, 330, calm(share)), lerp(112, 74, calm(share))), target: vector(-6, lerp(94, 78, calm(share)), -6), fov: 40, widen: 0.35 }),
};

/** Beside a ship in orbit, on the side that the Sun shines on. */
function onSunnySide(ship: VehicleState, sun: THREE.Vector3, [ahead, up, right]: readonly [number, number, number], fov: number): View {
  const side = Math.sign(directionsOf(ship).right.dot(sun)) || 1;
  return beside(ship, middleOf(ship, SHIP_MIDDLE), [ahead, up, right * side], fov);
}

// ─── The visitor's own cameras ───────────────────────────────

export const isShipsPart = ({ take }: FilmMoment): boolean => ['orbit', 're-entry', 'ship-catch'].includes(take.chapter);

function chase(scene: Scene): View {
  const isShip = isShipsPart(scene);
  const vehicle = isShip ? scene.ship : scene.booster;
  const isStacked = scene.mission < 140;
  const target = middleOf(vehicle, isShip ? SHIP_MIDDLE : isStacked ? STACK_MIDDLE : BOOSTER_MIDDLE);
  const size = isStacked ? 190 : 100;
  const side = Math.sign(directionsOf(vehicle).right.dot(scene.sun)) || 1;
  const view = beside(vehicle, target, [-size * 0.45, size * 0.28, size * 0.95 * side], 47);
  // Near the pad it keeps above the ground
  if (heightAt(view.eye) < 14) view.eye.addScaledVector(upAt(view.eye), 14 - heightAt(view.eye));
  return view;
}

/** A small camera on the hull: under the booster's grid fins, or beside the ship's nose, looking back. */
function onboard({ booster, ship, ...moment }: Scene): View {
  const isShip = isShipsPart(moment);
  const vehicle = isShip ? ship : booster;
  const on = (x: number, y: number, z: number) => vector(x, y, z).applyQuaternion(vehicle.turn).add(vehicle.base);
  const view = isShip
    ? { eye: on(-3.4, 38, 6.4), target: on(-1.4, 2, 7.6) }
    : { eye: on(-6.4, 60, 2.6), target: on(-5.6, 0, 1.2) };
  return { ...view, fov: 74, up: vector(-1, 0, 0).applyQuaternion(vehicle.turn), widen: 0 };
}

const OVER_THE_EDGE = 0.5; // share of the way to the middle of the mount
const STEPS_BACK = 13; // metres between the camera's height and a vehicle: when there is less, it makes way
const LENGTHS = { stack: 124.4, booster: 72.3, ship: 52.1 };

function tower(scene: Scene): View {
  const vehicle = isShipsPart(scene) ? scene.ship : scene.booster;
  const isStacked = scene.mission < 140;
  const target = middleOf(vehicle, isStacked ? 40 : 24);
  const eye = onTowerTop();
  const [lowest, length] = [vehicle.base.y, vehicle === scene.ship ? LENGTHS.ship : isStacked ? LENGTHS.stack : LENGTHS.booster];
  const gap = Math.max(lowest - eye.y, eye.y - lowest - length, 0);
  // Out over the railing, or the roof would hide the rocket on its mount
  eye.lerp(vector(0, eye.y, 0), OVER_THE_EDGE * THREE.MathUtils.smoothstep(gap, 0, STEPS_BACK));
  const distance = eye.distanceTo(target);
  return { eye, target, fov: THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(95 / distance)), 1.2, 72), widen: 0.2 };
}

const CHOSEN: Record<Exclude<CameraChoice, 'director'>, (scene: Scene) => View> = { chase, onboard, tower };

/** The tower only sees what happens within this many metres. */
const TOWER_SEES = 60_000;

/** Is this camera any use at this moment? */
export function isUseful(choice: CameraChoice, shot: Pick<Shot, 'take' | 'booster' | 'ship'>): boolean {
  if (choice !== 'tower') return true;
  const vehicle = isShipsPart(shot as Shot) ? shot.ship : shot.booster;
  return vehicle.base.length() < TOWER_SEES;
}

// ─── Putting it together ─────────────────────────────────────

/** Below this height the site is drawn in full; its photos do not reach farther than a few km. */
const SITE_CEILING = 4600;
const SITE_REACH = 5200;
const LOWEST_EYE = 3;
const [WIDE_SCREEN, NARROWEST] = [1.6, 0.46];

const matrix = new THREE.Matrix4();

export class Director {
  readonly globe: PadOnGlobe;
  private readonly states = { booster: newVehicleState(), ship: newVehicleState() };

  constructor(readonly flight: Flight) {
    this.globe = new PadOnGlobe(flight.data.pad);
  }

  /** @param states to be filled in; what is returned is only good until they are used again */
  sceneAt(film: number, states = this.states): Scene {
    const moment = momentAt(film);
    const { mission } = moment;
    const date = this.flight.dateAt(mission);
    const padTurn = this.globe.turnAt(date);
    return {
      ...moment, film, date, padTurn,
      booster: this.flight.stateOf('booster', mission, states.booster),
      ship: this.flight.stateOf('ship', mission, states.ship),
      sun: PadOnGlobe.sunAt(date).applyQuaternion(padTurn.clone().invert()),
    };
  }

  /** The picture that a camera takes of a scene. */
  shotOf(scene: Scene, pose: Pose): Shot {
    const height = heightAt(pose.eye);
    return {
      ...scene, ...pose,
      isOnSite: height < SITE_CEILING && Math.hypot(pose.eye.x, pose.eye.z) < SITE_REACH,
      boosterHeight: this.flight.heightOf(scene.booster.base),
      shipHeight: this.flight.heightOf(scene.ship.base),
      isStacked: scene.mission < this.flight.data.times.hotStaging,
    };
  }

  /** @param aspect width of the screen by its height */
  at(film: number, aspect: number, choice: CameraChoice = 'director', look: Look = newLook()): Shot {
    const scene = this.sceneAt(film);
    const chosen = choice !== 'director' && isUseful(choice, scene) ? CHOSEN[choice](scene) : MOVES[scene.take.id](scene);
    const { eye, target, up, aside = 0, ...view } = turned(chosen, look);
    const height = heightAt(eye);
    if (height < LOWEST_EYE && Math.hypot(eye.x, eye.z) < SITE_REACH) eye.y += LOWEST_EYE - height;
    const fov = lensFor({ eye, target, ...view }, aspect);
    const turn = new THREE.Quaternion().setFromRotationMatrix(matrix.lookAt(eye, target, up ?? upAt(eye)));
    return this.shotOf(scene, { eye, target, turn: makeRoom(turn, aside, fov, aspect), fov });
  }
}

/** Turns the camera to the left, so that its subject stands on the right and leaves room for words. Only wide screens have that room. */
function makeRoom(turn: THREE.Quaternion, aside: number, fov: number, aspect: number): THREE.Quaternion {
  const room = THREE.MathUtils.smoothstep(aspect, 1, 1.4) * aside;
  return room === 0 ? turn : turn.multiply(new THREE.Quaternion().setFromAxisAngle(vector(0, 1, 0), Math.atan(Math.tan(radians(fov / 2)) * aspect * 0.36 * room)));
}

/** On a narrow screen a lens that is wider from bottom to top, so that the sides are not cut off as much. */
function lensFor({ fov, widen = 0.5 }: View, aspect: number): number {
  const missing = WIDE_SCREEN / THREE.MathUtils.clamp(aspect, NARROWEST, WIDE_SCREEN);
  const half = Math.tan(radians(fov / 2)) * missing ** widen;
  return Math.min(100, 2 * THREE.MathUtils.radToDeg(Math.atan(half)));
}

/** The same view after the visitor has turned it around its subject. */
function turned(view: View, { yaw, pitch, zoom }: Look): View {
  if (yaw === 0 && pitch === 0 && zoom === 1) return view;
  const up = view.up ?? upAt(view.target);
  const back = view.eye.clone().sub(view.target);
  back.applyAxisAngle(up, yaw);
  const right = up.clone().cross(back).normalize();
  const height = Math.asin(THREE.MathUtils.clamp(back.dot(up) / back.length(), -1, 1));
  const LIMIT = 1.45;
  back.applyAxisAngle(right, -(THREE.MathUtils.clamp(height + pitch, -LIMIT, LIMIT) - height));
  return { ...view, eye: back.divideScalar(zoom).add(view.target) };
}
