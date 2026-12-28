/**
 * readouts.ts
 *
 * What the instruments of Flight 16 would show, worked out from the computed
 * path (flight.ts) and the air (atmosphere.ts). The path is drawn on a round
 * Earth; here every place goes back to the true, flattened one (WGS 84), or an
 * orbit would be kilometres off.
 */

import * as THREE from 'three';
import { sunlitFraction, sunPosition } from '../frames';
import { getGMST } from '../satellite-engine';
import { airAt, SEA_LEVEL_PRESSURE } from './atmosphere';
import type { Flight, Stage, TrackData } from './flight';

const G0 = 9.80665;
const EARTH = { mu: 3.986004418e14, equator: 6_378_137, flattening: 1 / 298.257223563, spin: 7.2921159e-5 };
const ECCENTRICITY_SQUARED = EARTH.flattening * (2 - EARTH.flattening);
const PAD_ABOVE_SEA = 1; // metres

/** Raptor 3 in newtons and seconds: 250 tonnes of thrust at sea level, 330 s there and 350 s in vacuum; 275 tonnes with the large nozzle (SpaceX, May 2026). */
const RAPTOR = { seaLevel: 250_000 * G0, impulse: { seaLevel: 330, vacuum: 350 }, vacuumKind: 275_000 * G0 };
const RAPTOR_IN_VACUUM = (RAPTOR.seaLevel * RAPTOR.impulse.vacuum) / RAPTOR.impulse.seaLevel;
const SHIP_SEA_LEVEL_ENGINES = 3;

/** Oxygen by methane, by mass: FAA, environmental assessment of Starship, 2021. */
const MIXTURE_RATIO = 3.6;

/**
 * Heat at the point where the air is stopped, W/m²: Sutton and Graves, NASA TR R-376 (1971), in the usual form
 * for the Earth's air. The radius of the nose is assumed: that of the hull, which comes in belly first.
 */
const SUTTON_GRAVES = 1.7415e-4;
export const NOSE_RADIUS = 4.5;
/** Black glazed tiles radiate more than 0.9 of what is possible (NASA Ames, on the tiles of the Shuttle). */
export const EMISSIVITY = 0.9;
const STEFAN_BOLTZMANN = 5.670374e-8;

/** Below this push of the air, in pascals, its direction means nothing. */
const FELT_WIND = 1;

export interface Motion {
  /** Degrees. */
  lat: number;
  lon: number;
  /** Metres above the sea. */
  height: number;
  /** Over the ground, which is also through the air: m/s. */
  speed: number;
  climb: number;
  /** Metres and m/s from the Earth's centre, on axes that turn with it. */
  at: THREE.Vector3;
  velocity: THREE.Vector3;
}

export interface Tanks { oxygen: number; methane: number }

export interface Numbers extends Motion {
  /** Metres along the ground from the pad. */
  distance: number;
  mach: number | null;
  /** Dynamic pressure, pascals. */
  push: number;
  /** Against the stars, m/s: without the turning of the Earth. */
  orbitalSpeed: number;
  /** In g, without gravity: 1 while it stands on the pad, 0 in free fall. */
  felt: number;
  /** Degrees above the horizon. */
  pathAngle: number | null;
  /** Degrees between the nose and the direction of flight. */
  attack: number | null;
  /** Newtons, less what the air takes away. */
  thrust: number;
  /** Tonnes; unknown while the ship is in orbit. */
  mass: number | null;
  tanks: Tanks | null;
  /** W/m², and the kelvins at which a surface would radiate all of it away. */
  heat: number;
  glow: number;
}

export interface Orbit {
  /** Metres above the equator's radius. */
  perigee: number;
  apogee: number;
  /** Degrees. */
  inclination: number;
  /** Seconds. */
  period: number;
}

const { clamp, degToRad, radToDeg } = THREE.MathUtils;

// ─── Places ──────────────────────────────────────────────────

/** Unit vectors to the east, up and to the south at a place, z to the north pole. */
function directionsAt(lat: number, lon: number) {
  const [p, l] = [degToRad(lat), degToRad(lon)];
  const east = new THREE.Vector3(-Math.sin(l), Math.cos(l), 0);
  const up = new THREE.Vector3(Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p));
  return { east, up, south: east.clone().cross(up) };
}

/** Metres from the Earth's centre. `up` stands at right angles on the flattened Earth. */
function placeOnEarth(up: THREE.Vector3, height: number): THREE.Vector3 {
  const bend = EARTH.equator / Math.sqrt(1 - ECCENTRICITY_SQUARED * up.z ** 2);
  return new THREE.Vector3(up.x * (bend + height), up.y * (bend + height), up.z * (bend * (1 - ECCENTRICITY_SQUARED) + height));
}

// ─── Single laws ─────────────────────────────────────────────

/** Newtons of one engine: the pressure of the air on its nozzle takes a fixed part of its thrust away. */
export const raptorThrust = (throttle: number, pressure: number): number =>
  Math.max(0, throttle * RAPTOR_IN_VACUUM - (RAPTOR_IN_VACUUM - RAPTOR.seaLevel) * (pressure / SEA_LEVEL_PRESSURE));

/** The ship climbs on three engines of each kind; the large nozzles only burn where there is no air. */
function thrustOf(stage: Stage, engines: number, throttle: number, pressure: number): number {
  if (engines === 0 || throttle === 0) return 0;
  const small = stage === 'ship' ? Math.min(engines, SHIP_SEA_LEVEL_ENGINES) : engines;
  return small * raptorThrust(throttle, pressure) + (engines - small) * throttle * RAPTOR.vacuumKind;
}

const tanksOf = (tonnes: number): Tanks => ({ oxygen: (tonnes * MIXTURE_RATIO) / (1 + MIXTURE_RATIO), methane: tonnes / (1 + MIXTURE_RATIO) });

/** @param speed through the air, m/s */
export const stagnationHeat = (density: number, speed: number): number => SUTTON_GRAVES * Math.sqrt(density / NOSE_RADIUS) * speed ** 3;

/** Kelvins at which a surface gives off as much heat as it gets. */
export const radiatingTemperature = (heat: number): number => (heat / (EMISSIVITY * STEFAN_BOLTZMANN)) ** 0.25;

/** The free orbit of something at a place with a speed, both on axes fixed to the stars. */
export function orbitOf(at: THREE.Vector3, velocity: THREE.Vector3): Orbit {
  const spin = at.clone().cross(velocity);
  const halfLength = 1 / (2 / at.length() - velocity.lengthSq() / EARTH.mu);
  const eccentricity = Math.sqrt(Math.max(0, 1 - spin.lengthSq() / (EARTH.mu * halfLength)));
  return {
    perigee: halfLength * (1 - eccentricity) - EARTH.equator,
    apogee: halfLength * (1 + eccentricity) - EARTH.equator,
    inclination: radToDeg(Math.acos(spin.z / spin.length())),
    period: 2 * Math.PI * Math.sqrt(halfLength ** 3 / EARTH.mu),
  };
}

function valueAt({ time }: TrackData, values: readonly number[], when: number): number {
  const after = time.findIndex(t => t > when);
  if (after <= 0) return after === 0 ? values[0] : values.at(-1)!;
  const share = (when - time[after - 1]) / (time[after] - time[after - 1]);
  return values[after - 1] + (values[after] - values[after - 1]) * share;
}

/** Shortest way from one longitude to another, degrees, positive to the east. */
const eastwards = (from: number, to: number): number => THREE.MathUtils.euclideanModulo(to - from + 180, 360) - 180;

const EARTH_SPIN = new THREE.Vector3(0, 0, EARTH.spin);
/** A speed over the ground without the turning of the Earth. */
const againstTheStars = (at: THREE.Vector3, velocity: THREE.Vector3): THREE.Vector3 => EARTH_SPIN.clone().cross(at).add(velocity);

// ─── The flight ──────────────────────────────────────────────

const HALF_A_STEP = 0.05; // seconds, to measure speeds with
const TRIP_STEP = 120; // seconds, short enough to see every crossing of the date line
const POINTS_PER_ORBIT = 36;

export class Readouts {
  private readonly pad;
  /** Degrees travelled to the east since liftoff, every TRIP_STEP seconds. */
  private readonly travelled: number[] = [0];
  private readonly coasting: Orbit;

  constructor(readonly flight: Flight) {
    this.pad = directionsAt(flight.data.pad.lat, flight.data.pad.lon);
    const { shipCatch, insertionEnd } = flight.data.times;
    let before = this.placeOf('ship', 0).lon;
    for (let time = TRIP_STEP; time < shipCatch + TRIP_STEP; time += TRIP_STEP) {
      const { lon } = this.placeOf('ship', time);
      this.travelled.push(this.travelled.at(-1)! + eastwards(before, lon));
      before = lon;
    }
    this.coasting = this.meanOrbit(insertionEnd + 1);
  }

  /** Where the balance point of a stage is. */
  placeOf(stage: Stage, time: number) {
    const { base, axis } = this.flight.stateOf(stage, time);
    const { balance, radius } = this.flight.data;
    // The path is that of the balance point, and that is what flies through the orbit
    const { x, y, z } = base.addScaledVector(axis, balance[stage]);
    const up = new THREE.Vector3().addScaledVector(this.pad.east, x).addScaledVector(this.pad.up, y + radius).addScaledVector(this.pad.south, z);
    const height = up.length() - radius + PAD_ABOVE_SEA;
    up.normalize();
    return { lat: radToDeg(Math.asin(up.z)), lon: radToDeg(Math.atan2(up.y, up.x)), height, up, at: placeOnEarth(up, height) };
  }

  /** Speeds come from the path itself, because the samples in orbit are two minutes apart. */
  motionOf(stage: Stage, time: number): Motion {
    const { hotStaging } = this.flight.data.times;
    const here = this.placeOf(stage, time);
    // Never across the moment of staging, where one track ends and another begins
    const [from, to] = time < hotStaging ? [time - HALF_A_STEP, Math.min(time + HALF_A_STEP, hotStaging - 1e-6)] : [Math.max(time - HALF_A_STEP, hotStaging), time + HALF_A_STEP];
    const velocity = this.placeOf(stage, to).at.sub(this.placeOf(stage, from).at).divideScalar(to - from);
    const { lat, lon, height, at, up } = here;
    return { lat, lon, height, at, velocity, speed: velocity.length(), climb: velocity.dot(up) };
  }

  /** Everything about one stage at a moment, in seconds after liftoff. */
  numbersOf(stage: Stage, time: number): Numbers {
    const { data } = this.flight;
    const { engines, throttle, axis, speed: course } = this.flight.stateOf(stage, time);
    const motion = this.motionOf(stage, time);
    const { speed, climb, height } = motion;
    const air = airAt(height);
    const push = 0.5 * air.density * speed ** 2;
    const heat = stagnationHeat(air.density, speed);
    const isMoving = speed > 1;
    const track = time < data.times.hotStaging ? data.tracks.stack : data.tracks[stage];
    const isHeld = time <= 0 || time >= data.times[stage === 'ship' ? 'shipCatch' : 'boosterCatch'];
    return {
      ...motion, push, heat,
      distance: data.radius * this.pad.up.angleTo(directionsAt(motion.lat, motion.lon).up),
      orbitalSpeed: againstTheStars(motion.at, motion.velocity).length(),
      mach: air.sound && speed / air.sound,
      felt: isHeld ? 1 : valueAt(track, track.felt, time),
      pathAngle: isMoving ? radToDeg(Math.asin(clamp(climb / speed, -1, 1))) : null,
      attack: isMoving && push > FELT_WIND ? radToDeg(axis.angleTo(course)) : null,
      thrust: thrustOf(stage, engines, throttle, air.pressure),
      mass: this.isUnknown(stage, time) ? null : valueAt(track, track.mass, time),
      tanks: this.tanksAt(stage, time),
      glow: radiatingTemperature(heat),
    };
  }

  /** Nobody has said what the ship still carried between its cutoff and the burn home. */
  private isUnknown(stage: Stage, time: number): boolean {
    const { seco, deorbitStart } = this.flight.data.times;
    return stage === 'ship' && time > seco && time < deorbitStart;
  }

  /** What is left for the engines, tonnes. */
  tanksAt(stage: Stage, time: number): Tanks | null {
    const { tracks, times, dry } = this.flight.data;
    if (this.isUnknown(stage, time)) return null;
    const isLoaded = time <= (stage === 'booster' ? times.hotStaging : times.seco);
    const track = stage === 'booster' && isLoaded ? tracks.stack : tracks[stage];
    const mass = valueAt(track, track.mass, time);
    // On the way up it also carries the ship, or the satellites: there only what it has lost is known
    return tanksOf(isLoaded ? track.propellant[0] - (track.mass[0] - mass) : mass - dry[stage]);
  }

  /** The ship's orbit: while its engines burn it changes all the time, between two burns it stays the same. */
  orbitAt(time: number): Orbit {
    const { seco, insertionStart, insertionEnd, deorbitStart, deorbitEnd } = this.flight.data.times;
    if (time > insertionEnd && time < deorbitStart) return this.coasting;
    if (time > deorbitEnd) return this.orbitAtMoment(deorbitEnd + 1);
    return this.orbitAtMoment(time > seco && time < insertionStart ? seco + 1 : time);
  }

  private orbitAtMoment(time: number): Orbit {
    const { at, velocity } = this.motionOf('ship', time);
    return orbitOf(at, againstTheStars(at, velocity));
  }

  /** The average over one trip, as orbits are listed: the Earth's bulge moves the numbers of single moments by ten kilometres. */
  private meanOrbit(from: number): Orbit {
    const { period } = this.orbitAtMoment(from);
    const orbits = Array.from({ length: POINTS_PER_ORBIT }, (_, k) => this.orbitAtMoment(from + (k * period) / POINTS_PER_ORBIT));
    const mean = (key: keyof Orbit) => orbits.reduce((sum, orbit) => sum + orbit[key], 0) / orbits.length;
    return { perigee: mean('perigee'), apogee: mean('apogee'), inclination: mean('inclination'), period: mean('period') };
  }

  /** Times around the Earth since liftoff, counted at the longitude of the pad. */
  tripsAt(time: number): number {
    const row = clamp(Math.floor(time / TRIP_STEP), 0, this.travelled.length - 1);
    const degrees = this.travelled[row] + eastwards(this.placeOf('ship', row * TRIP_STEP).lon, this.placeOf('ship', time).lon);
    return degrees / 360;
  }

  /** 1 = full sunlight, 0 = in the shadow of the Earth. */
  sunlightAt(stage: Stage, time: number): number {
    const date = this.flight.dateAt(time);
    const { x, y, z } = this.placeOf(stage, time).at.applyAxisAngle(new THREE.Vector3(0, 0, 1), getGMST(date)).divideScalar(1000);
    return sunlitFraction([x, y, z], sunPosition(date));
  }
}
