/**
 * director.ts
 *
 * Where the camera of the ride is at any film time, and what it looks at.
 *
 * All places are km from the Earth's centre on Earth's scene axes (x and z in
 * the equator, y north), in double precision: metres still count next to the
 * space station, and Saturn is a billion kilometres away. Every world, the
 * station and the Sun stand where they are at the date of the ride. Only the
 * traveller moves faster than anything can.
 */

import * as THREE from 'three';
import { eciToSceneAxes, sunPosition, type Vec3 } from '@/lib/frames';
import { observerEci, type SatellitePosition } from '@/lib/satellite-engine';
import { getBody } from '@/lib/solar/bodies';
import { getDeepSkyObject, photoAxes, photoHalfSize } from '@/lib/solar/deep-sky';
import { axesOf } from '@/lib/solar/orientation';
import { EARTH_RADIUS_KM, MOON_RADIUS_KM } from '@/lib/space-scale';
import { SolarSystemFromEarth } from './axes';
import { curve, curveLog, ease, lerp, lerpLog, turnTowards, type Key } from './curves';
import { KM_PER_LIGHT_YEAR } from '../distance-words';
import { actAt, FILM_SECONDS, startOf, type ActId } from './film';
import type { RidePlan } from './plan';

export const NEBULA_ID = 'm42';
const SATURN_KM = 60268; // its radius at the equator
const RINGS = 2.27; // outer edge of the bright rings, in Saturn's radii

/** Where the Cupola is on the station, metres forward, up and to starboard of the model's middle. */
export const CUPOLA = new THREE.Vector3(-4.9, -2.1, -7.3);

export interface NebulaView {
  /** 0 = here, 1 = there. */
  share: number;
  /** From the camera to its middle, in half photo widths. */
  distance: number;
  /** The camera's turn on the axes of its photo. */
  orbit: THREE.Quaternion;
}

export interface Shot {
  time: number;
  act: ActId;
  date: Date;
  eye: THREE.Vector3;
  /** The camera's turn on Earth's scene axes. */
  turn: THREE.Quaternion;
  /** Degrees from bottom to top. */
  fov: number;
  /** Unit vector to the Sun from the Earth. */
  sun: THREE.Vector3;
  /** Null when it is too far away to see. */
  station: { centre: THREE.Vector3; axes: THREE.Quaternion; isOutside: boolean } | null;
  /** The camera, metres from the Cupola on the station's axes; null outside of it. */
  cupola: THREE.Vector3 | null;
  nebula: NebulaView | null;
  /** Longitude side of the Moon that is flown over. */
  moonSide: 1 | -1;
  /** How many times softer than usual the land may be, where it rushes by. */
  landSoftness?: number;
}

interface Pose { eye: THREE.Vector3; turn: THREE.Quaternion; fov: number }

const rad = THREE.MathUtils.degToRad;
const deg = THREE.MathUtils.radToDeg;
const basis = new THREE.Matrix4();

/** The turn of a camera that looks along `ahead`, with `up` upwards on the screen. */
export function lookAlong(ahead: THREE.Vector3, up: THREE.Vector3): THREE.Quaternion {
  const z = ahead.clone().normalize().negate();
  const x = new THREE.Vector3().crossVectors(up, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
}

const scene = (v: Vec3): THREE.Vector3 => new THREE.Vector3(...eciToSceneAxes(v));
const slerp = (a: THREE.Quaternion, b: THREE.Quaternion, share: number): THREE.Quaternion => a.clone().slerp(b, share);
/** From one place to another without going through the Earth: a station may be met thousands of kilometres away. */
function overTheCurve(from: THREE.Vector3, to: THREE.Vector3, share: number): THREE.Vector3 {
  const [a, b] = [from.length(), to.length()];
  return turnTowards(from.clone().divideScalar(a), to.clone().divideScalar(b), share, new THREE.Vector3()).multiplyScalar(lerp(a, b, share));
}

/**
 * From one place to another around the Earth, covering equal shares of the distance in equal times.
 * `via` is a direction to pass on the way: between opposite places there is no shortest way.
 */
function goAround(from: THREE.Vector3, via: THREE.Vector3, to: THREE.Vector3, share: number): THREE.Vector3 {
  const [a, b] = [from.length(), to.length()];
  const [first, last] = [from.clone().divideScalar(a), to.clone().divideScalar(b)];
  const [leaving, coming] = [turnTowards(first, via, share, new THREE.Vector3()), turnTowards(via, last, share, new THREE.Vector3())];
  return turnTowards(leaving, coming, share, new THREE.Vector3()).multiplyScalar(lerpLog(a, b, share));
}

const [STATION, MOON, SATURN, NEBULA, HOME] = (['station', 'moon', 'saturn', 'nebula', 'home'] as const).map(startOf);

// ─── Keys: [film time, value] ────────────────────────────────

const LAUNCH = {
  range: [[0, 5.2], [2.5, 6.2], [6, 14], [10, 60], [14, 240], [20, 900]] as Key[], // km from the city
  elevation: [[0, 33], [6, 46], [12, 56], [20, 42]] as Key[], // of the camera, seen from the city
  pitch: [[0, -13], [2, -15], [6.5, -40], [11, -52], [15, -36], [19, -13]] as Key[],
  fov: [[0, 55], [20, 50]] as Key[],
};

const APPROACH = {
  distance: [[14, 700], [18.5, 130], [22, 4], [25, 0.21], [27, 0.135], [33, 0.115]] as Key[], // km from the station
  /** Around the station: from where the Sun lights it, slowly past it. */
  around: [[22, 26], [33, -14]] as Key[],
  height: [[22, 17], [30, 9], [33, -12]] as Key[],
};
const IN_CUPOLA = 1.02; // metres above its round window
const BELOW_CUPOLA = 16;

const DEPART_HEIGHT: Key[] = [[MOON - 0.3, 400], [MOON + 1.2, 900], [MOON + 2.6, 7600], [MOON + 5, 42_000], [MOON + 8, 330_000]];

const LIMB = {
  /** Still to go to the place behind the Moon's edge, km. */
  toGo: [[MOON + 2, 372_000], [MOON + 4.6, 335_000], [MOON + 6.6, 60_000], [MOON + 8.3, 3200], [MOON + 9.4, 60], [MOON + 10, 1]] as Key[],
  /** Above the line from the Earth that just touches the Moon, km. */
  above: [[MOON + 6, 2600], [MOON + 8, 330], [MOON + 9.4, -6], [MOON + 10, -24], [MOON + 11, -18], [SATURN, 44]] as Key[],
  behind: 640,
  fov: [[MOON, 60], [MOON + 2.4, 46], [MOON + 6, 34], [MOON + 9.2, 17], [SATURN - 0.4, 16], [SATURN + 2, 44]] as Key[],
};

const NEAR_SATURN = {
  leaveMoon: [[SATURN - 0.6, 0.01], [SATURN + 0.6, 900], [SATURN + 1.6, 60_000]] as Key[],
  from: SATURN + 1.6,
  sunny: SATURN + 5,
  close: SATURN + 9.4,
  behind: SATURN + 13.6,
};

const NEBULA_KEYS = {
  distance: [[NEBULA + 1.4, 193], [NEBULA + 5.6, 2.7], [NEBULA + 9, 1.15], [HOME, 0.62], [HOME + 1.6, 193]] as Key[],
  around: [[NEBULA + 4, 0], [HOME, 46], [HOME + 1.4, 40]] as Key[],
  above: [[NEBULA + 4, 0], [HOME, -13], [HOME + 1.4, -10]] as Key[],
};

const HOMECOMING = {
  height: [[HOME + 1.4, 1.2e9], [HOME + 4.6, 90_000], [HOME + 7.4, 23_000], [FILM_SECONDS, 17_500]] as Key[],
};

/** Everything about the Moon, Saturn and the nebula that hardly changes during a ride. */
export interface Stage {
  sky: SolarSystemFromEarth;
  sun: THREE.Vector3;
  moon: THREE.Vector3;
  /** From the Moon towards the Earth, and towards the sunlit edge of its disc. */
  moonToEarth: THREE.Vector3;
  limb: THREE.Vector3;
  moonSide: 1 | -1;
  saturn: THREE.Vector3;
  /** At Saturn: in the plane of the rings towards the Sun, across, and out of it on the sunlit side. */
  rings: { sunward: THREE.Vector3; across: THREE.Vector3; up: THREE.Vector3 };
  /** The last view back: direction from Saturn, distance in Saturn's radii. */
  lookBack: { direction: THREE.Vector3; distance: number };
  nebulaAxes: THREE.Quaternion;
}

export type StationAt = (date: Date) => Pick<SatellitePosition, 'latitude' | 'longitude' | 'altitude'> | null;

export class Director {
  readonly stage: Stage;
  private readonly lookAzimuth: number;

  /**
   * @param aspect   width of the picture by its height
   * @param groundKm height of the city above the sea
   */
  constructor(readonly plan: RidePlan, private readonly stationAt: StationAt, readonly aspect: number, private readonly groundKm = 0) {
    this.stage = this.setStage();
    this.lookAzimuth = this.awayFromSun();
  }

  dateAt(time: number): Date {
    return new Date(this.plan.departure.getTime() + time * 1000);
  }

  at(time: number): Shot {
    const t = THREE.MathUtils.clamp(time, 0, FILM_SECONDS);
    const pose = this.pose(t);
    const isNearStation = t > STATION - 3 && t < MOON + 0.6;
    const cupola = t > STATION + 11.2 && t < MOON + 0.6 ? this.inCupola(t, pose.eye) : null;
    return {
      ...pose, time: t, act: actAt(t).id, date: this.dateAt(t), sun: this.stage.sun, moonSide: this.stage.moonSide, cupola, nebula: this.nebula(t),
      station: isNearStation ? { ...this.station(t), isOutside: t < STATION + 14.2 } : null,
    };
  }

  /** Vertical angle of view that shows something of this angular radius from side to side. */
  private fovToFit(radius: number, share = 0.86): number {
    return deg(2 * Math.atan(Math.tan(radius) / share / Math.min(this.aspect, 1.5)));
  }

  private pose(t: number): Pose {
    if (t < STATION - 6) return this.launch(t);
    if (t < MOON - 0.3) {
      const near = this.nearStation(t);
      const launch = this.launch(t);
      const share = ease(t, STATION - 6, STATION - 0.6);
      return {
        eye: overTheCurve(launch.eye, near.eye, share),
        turn: slerp(launch.turn, near.turn, ease(t, STATION - 2.6, STATION + 2)),
        fov: lerp(launch.fov, near.fov, share),
      };
    }
    if (t < SATURN + 1.6) return this.toMoon(t);
    if (t < NEBULA) return this.nearSaturn(t);
    if (t < HOME) return this.atNebula(t);
    // The way back begins at the nebula and ends over the Earth
    return this.turnHome(this.atNebula(Math.min(t, HOME + 1.5)), this.atHome(Math.max(t, HOME + 1.5)), t);
  }

  // ─── Up from the city ──────────────────────────────────────

  /** A place on or above the Earth as it turns. */
  private overEarth(lat: number, lon: number, heightKm: number, date: Date): THREE.Vector3 {
    return scene(observerEci(lat, lon, date, EARTH_RADIUS_KM + heightKm));
  }

  cityAt(time: number): THREE.Vector3 {
    return this.overEarth(this.plan.city.lat, this.plan.city.lon, this.groundKm, this.dateAt(time));
  }

  /** The land is seen best with the Sun behind and to one side. */
  private awayFromSun(): number {
    const { up, east, north } = localAxes(this.cityAt(0));
    const flat = this.stage.sun.clone().addScaledVector(up, -this.stage.sun.dot(up));
    return Math.atan2(flat.dot(east), flat.dot(north)) + rad(180 - 38);
  }

  private launch(t: number): Pose {
    const city = this.cityAt(t);
    const { up, east, north } = localAxes(city);
    const ahead = north.clone().multiplyScalar(Math.cos(this.lookAzimuth)).addScaledVector(east, Math.sin(this.lookAzimuth));
    const elevation = rad(curve(LAUNCH.elevation, t));
    const eye = city.clone().addScaledVector(
      up.clone().multiplyScalar(Math.sin(elevation)).addScaledVector(ahead, -Math.cos(elevation)), curveLog(LAUNCH.range, t),
    );
    const here = eye.clone().normalize();
    const level = ahead.clone().addScaledVector(here, -ahead.dot(here)).normalize();
    const pitch = rad(curve(LAUNCH.pitch, t));
    const look = level.multiplyScalar(Math.cos(pitch)).addScaledVector(here, Math.sin(pitch));
    return { eye, turn: lookAlong(look, here), fov: curve(LAUNCH.fov, t) };
  }

  // ─── The space station ─────────────────────────────────────

  private stationPlace(date: Date): THREE.Vector3 {
    const at = this.stationAt(date);
    if (!at) throw new Error('The orbit of the space station is not known');
    return this.overEarth(at.latitude, at.longitude, at.altitude, date);
  }

  /** Its middle, and the turn of its axes: x forward, y up, z to starboard. */
  private station(t: number): { centre: THREE.Vector3; axes: THREE.Quaternion } {
    const date = this.dateAt(t);
    const centre = this.stationPlace(date);
    const forward = this.stationPlace(new Date(date.getTime() + 1000)).sub(this.stationPlace(new Date(date.getTime() - 1000)));
    const up = centre.clone().normalize();
    const starboard = new THREE.Vector3().crossVectors(forward, up).normalize();
    return { centre, axes: new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(new THREE.Vector3().crossVectors(up, starboard), up, starboard)) };
  }

  private nearStation(t: number): Pose {
    const { centre, axes } = this.station(t);
    const back = axes.clone().invert();
    const sun = this.stage.sun.clone().applyQuaternion(back);
    const up = new THREE.Vector3(0, 1, 0);

    // The side the Sun is on, across the long truss rather than along it
    const sunny = Math.atan2(THREE.MathUtils.clamp(sun.z, -0.45, 0.45) || 0.3, sun.x < 0 ? -1 : 1);
    const turnBy = Math.sign(sunny * Math.cos(sunny)) || 1;
    const around = sunny + rad(curve(APPROACH.around, t)) * turnBy;
    const height = rad(curve(APPROACH.height, t));
    const beside = new THREE.Vector3(Math.cos(around) * Math.cos(height), Math.sin(height), Math.sin(around) * Math.cos(height));

    const start = this.launch(STATION - 6);
    const first = start.eye.clone().sub(this.station(STATION - 6).centre).applyQuaternion(back).normalize();
    const direction = turnTowards(first, beside, ease(t, STATION - 6, STATION + 4), new THREE.Vector3());
    const roomy = Math.max(1, 1.1 / this.aspect); // the station is wider than a tall screen
    const outside = direction.multiplyScalar(curveLog(APPROACH.distance, t) * roomy);
    const atStation = lookAlong(outside.clone().negate(), up);

    const window = CUPOLA.clone().divideScalar(1000);
    const below = window.clone().add(new THREE.Vector3(0.004, -BELOW_CUPOLA / 1000, 0));
    const inside = window.clone().add(new THREE.Vector3(0, IN_CUPOLA / 1000, 0));
    const through = window.clone().add(new THREE.Vector3(0.0006, -0.0052, 0));
    const place = outside.clone()
      .lerp(below, ease(t, STATION + 10.4, STATION + 14.4))
      .lerp(inside, ease(t, STATION + 13.6, STATION + 17))
      .lerp(through, ease(t, MOON - 1.9, MOON - 0.1));

    // From the station down to the Earth ahead of it
    const pitch = rad(curve([[STATION + 12, -58], [STATION + 17, -40], [MOON - 1.6, -33], [MOON - 0.2, -56]], t));
    const heading = rad(curve([[STATION + 15, -14], [MOON - 1, 12]], t));
    const down = new THREE.Vector3(Math.cos(pitch) * Math.cos(heading), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading));
    const turn = slerp(atStation, lookAlong(down, up), ease(t, STATION + 10.6, STATION + 14));
    return {
      eye: place.applyQuaternion(axes).add(centre),
      turn: axes.clone().multiply(turn),
      fov: curve([[STATION, 46], [STATION + 11, 46], [STATION + 16.5, this.aspect < 1 ? 78 : 66], [MOON, 60]], t),
    };
  }

  private inCupola(t: number, eye: THREE.Vector3): THREE.Vector3 {
    const { centre, axes } = this.station(t);
    return eye.clone().sub(centre).applyQuaternion(axes.clone().invert()).multiplyScalar(1000).sub(CUPOLA);
  }

  // ─── To the Moon, looking back ─────────────────────────────

  private toMoon(t: number): Pose {
    const start = this.nearStation(MOON - 0.3);
    const outwards = start.eye.clone().normalize();
    // Sunlit land first; the way bends towards the Moon later
    const rising = outwards.clone().multiplyScalar(EARTH_RADIUS_KM + curveLog(DEPART_HEIGHT, t));
    const limb = this.behindMoon(t);
    // Over the sunlit side, passing north of the Sun's direction
    const via = outwards.clone().add(this.stage.moon.clone().normalize()).addScaledVector(this.stage.sun, 0.9).add(new THREE.Vector3(0, 0.6, 0)).normalize();
    const eye = goAround(rising, via, limb, ease(t, MOON + 2, MOON + 7));

    const { limb: up } = this.stage;
    const fov = curve(LIMB.fov, t);
    // The Earth stands above the middle, the Moon's horizon below it
    const arrived = ease(t, MOON + 6, MOON + 9);
    const toEarth = eye.clone().normalize().negate();
    const lowered = toEarth.clone().addScaledVector(up, -Math.tan(rad(fov * 0.13)) * arrived);
    // Straight down at first, then carried along on the way around the Earth without rolling
    const straightDown = lookAlong(outwards.clone().negate(), new THREE.Vector3(0, 1, 0).applyQuaternion(start.turn));
    const flying = new THREE.Quaternion().setFromUnitVectors(outwards, eye.clone().normalize()).multiply(straightDown);
    const leaving = slerp(start.turn, flying, ease(t, MOON - 0.3, MOON + 2.6));
    const atMoon = lookAlong(lowered, up);
    const back = t < SATURN ? slerp(leaving, atMoon, ease(t, MOON + 3, MOON + 8)) : this.lookBackAtMoon();
    return { eye, fov, turn: this.turnToSaturn(back, this.saturnPose(NEAR_SATURN.from).turn, t) };
  }

  /** From the Earth to Saturn over the open sky, so that the view does not pass through the Moon. */
  private turnToSaturn(back: THREE.Quaternion, onward: THREE.Quaternion, t: number): THREE.Quaternion {
    const { limb, moonToEarth } = this.stage;
    const upwards = lookAlong(limb.clone().addScaledVector(moonToEarth, 0.35), moonToEarth.clone().negate());
    const share = ease(t, SATURN - 0.5, SATURN + 3.4);
    return slerp(slerp(back, upwards, share), slerp(upwards, onward, share), share);
  }

  private behindMoon(t: number): THREE.Vector3 {
    const { moon, moonToEarth, limb } = this.stage;
    const side = new THREE.Vector3().crossVectors(limb, moonToEarth);
    const lift = t > SATURN - 0.6 ? curveLog(NEAR_SATURN.leaveMoon, t) : 0;
    return moon.clone()
      .addScaledVector(moonToEarth, curveLog(LIMB.toGo, t) - LIMB.behind)
      .addScaledVector(limb, MOON_RADIUS_KM + curve(LIMB.above, t) + lift)
      .addScaledVector(side, curve([[MOON + 9, -26], [SATURN, 26]], t));
  }

  // ─── Saturn ────────────────────────────────────────────────

  private nearSaturn(t: number): Pose {
    const pose = this.saturnPose(t);
    return {
      ...pose,
      turn: this.turnToSaturn(this.lookBackAtMoon(), pose.turn, t),
      fov: lerp(curve(LIMB.fov, t), pose.fov, ease(t, SATURN + 1.6, SATURN + 4)),
    };
  }

  /** The turn of the last view of the Earth over the Moon's horizon. */
  private lookBackAtMoon(): THREE.Quaternion {
    const eye = this.behindMoon(SATURN);
    const lowered = eye.normalize().negate().addScaledVector(this.stage.limb, -Math.tan(rad(curve(LIMB.fov, SATURN) * 0.13)));
    return lookAlong(lowered, this.stage.limb);
  }

  private saturnPose(t: number): Pose {
    const { saturn, rings, lookBack } = this.stage;
    const { from, sunny, close, behind } = NEAR_SATURN;
    const start = this.behindMoon(from).sub(saturn);
    const anglesOf = (v: THREE.Vector3) => ({
      around: Math.atan2(v.dot(rings.across), v.dot(rings.sunward)), above: Math.asin(v.dot(rings.up) / v.length()),
    });
    const [first, last] = [anglesOf(start), anglesOf(lookBack.direction)];
    // Around the side that leads to the last view without passing over the start
    const way = last.around >= 0 ? 1 : -1;
    const roomy = Math.max(1, 0.95 / this.aspect);
    const around = curve([[from, first.around], [sunny, rad(34) * way], [close, rad(98) * way], [behind, last.around]], t);
    const above = curve([[from, first.above], [sunny, rad(17)], [close, rad(8)], [behind, last.above]], t);
    const distance = curveLog([
      [from, start.length()], [sunny, 7.6 * SATURN_KM * roomy], [close, 3.5 * SATURN_KM * Math.sqrt(roomy)],
      [behind, lookBack.distance * SATURN_KM], [NEBULA + 1, lookBack.distance * 1.03 * SATURN_KM],
    ], t);
    const direction = rings.sunward.clone().multiplyScalar(Math.cos(around) * Math.cos(above))
      .addScaledVector(rings.across, Math.sin(around) * Math.cos(above)).addScaledVector(rings.up, Math.sin(above));
    const lastFov = this.fovToFit(Math.asin(RINGS / lookBack.distance), 0.8);
    return {
      eye: saturn.clone().addScaledVector(direction, distance),
      turn: lookAlong(direction.negate(), rings.up),
      fov: curve([[from, 44], [sunny, 44], [close, 54], [behind, lastFov]], t),
    };
  }

  // ─── The nebula ────────────────────────────────────────────

  private nebula(t: number): NebulaView | null {
    if (t < NEBULA + 1.4 || t > HOME + 1.6) return null;
    const angles = new THREE.Euler(-rad(curve(NEBULA_KEYS.above, t)), rad(curve(NEBULA_KEYS.around, t)), 0, 'YXZ');
    return {
      share: ease(t, NEBULA + 1.8, NEBULA + 4.4) * (1 - ease(t, HOME + 0.3, HOME + 1.5)),
      distance: curveLog(NEBULA_KEYS.distance, t),
      orbit: new THREE.Quaternion().setFromEuler(angles),
    };
  }

  private atNebula(t: number): Pose {
    const saturn = this.saturnPose(Math.min(t, NEBULA + 1));
    const nebula = this.nebula(t);
    const aim = this.stage.nebulaAxes.clone();
    if (nebula) aim.multiply(nebula.orbit);
    const turning = ease(t, NEBULA, NEBULA + 3.2);
    const wide = this.aspect < 1 ? 62 : 50;
    return { eye: saturn.eye, turn: slerp(saturn.turn, aim, turning), fov: lerp(saturn.fov, wide, turning) };
  }

  private turnHome(away: Pose, home: Pose, t: number): Pose {
    const share = ease(t, HOME + 0.2, HOME + 2.8);
    return { eye: t < HOME + 1.5 ? away.eye : home.eye, turn: slerp(away.turn, home.turn, share), fov: lerp(away.fov, home.fov, share) };
  }

  // ─── Home ──────────────────────────────────────────────────

  private atHome(t: number): Pose {
    const height = curveLog(HOMECOMING.height, t);
    const from = this.saturnPose(NEBULA + 1).eye.normalize();
    const { up, north } = localAxes(this.cityAt(t));
    // A little to the side of the city, towards the equator and the Sun, so that it does not stand in the middle
    const over = up.clone().addScaledVector(north, this.plan.city.lat > 0 ? -0.3 : 0.3).addScaledVector(this.stage.sun, 0.22).normalize();
    const direction = turnTowards(from, over, ease(t, HOME + 1.4, HOME + 6), new THREE.Vector3());
    const eye = direction.clone().multiplyScalar(EARTH_RADIUS_KM + height);
    const turn = lookAlong(direction.clone().negate(), new THREE.Vector3(0, 1, 0));
    const whole = this.fovToFit(Math.asin(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + 17_500)), this.aspect < 1 ? 0.9 : 0.62);
    return { eye, turn, fov: whole };
  }

  // ─── The worlds ────────────────────────────────────────────

  private setStage(): Stage {
    const date = this.dateAt(startOf('moon'));
    const sky = new SolarSystemFromEarth(date);
    const sun = scene(sunPosition(date)).normalize();

    const moon = sky.position('moon');
    const moonToEarth = moon.clone().normalize().negate();
    const moonNorth = sky.direction(axesOf(getBody('moon')!, sky.days).north);
    const east = new THREE.Vector3().crossVectors(moonNorth, moonToEarth).normalize();
    const moonSide = east.dot(sun) >= 0 ? 1 : -1;

    const saturn = sky.position('saturn');
    const toSun = sky.position('sun').sub(saturn).normalize();
    const toEarth = saturn.clone().normalize().negate();
    const up = sky.direction(axesOf(getBody('saturn')!, sky.days).north);
    if (up.dot(toSun) < 0) up.negate();
    const sunward = toSun.clone().addScaledVector(up, -toSun.dot(up)).normalize();

    return {
      sky, sun, moon, moonToEarth, limb: east.multiplyScalar(moonSide), moonSide, saturn,
      rings: { sunward, across: new THREE.Vector3().crossVectors(up, sunward), up },
      lookBack: lookBackFrom(toSun, toEarth), nebulaAxes: this.nebulaAxes(sky),
    };
  }

  private nebulaAxes(sky: SolarSystemFromEarth): THREE.Quaternion {
    const { towards, right, up } = photoAxes(getDeepSkyObject(NEBULA_ID)!);
    const [x, y, z] = [right, up, towards].map(axis => sky.directionFromEquator(axis));
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z.negate()));
  }

  // ─── What the captions tell ────────────────────────────────

  /** From the city to the camera, km. */
  distanceFromHome(time: number): number {
    const shot = this.at(time);
    if (shot.nebula && shot.nebula.share > 0) {
      const nebula = getDeepSkyObject(NEBULA_ID)!;
      const fromEarth = 1 / photoHalfSize(nebula)[0];
      return Math.max(shot.eye.length(), nebula.distance * KM_PER_LIGHT_YEAR * (1 - Math.min(1, shot.nebula.distance / fromEarth)));
    }
    return shot.eye.distanceTo(this.cityAt(shot.time));
  }
}

/** Straight up from a place, and its compass, on Earth's scene axes. */
function localAxes(place: THREE.Vector3): { up: THREE.Vector3; east: THREE.Vector3; north: THREE.Vector3 } {
  const up = place.clone().normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
  return { up, east, north: new THREE.Vector3().crossVectors(up, east) };
}

const [NEAREST_LOOK_BACK, FARTHEST_LOOK_BACK] = [9, 130]; // Saturn's radii
const SUN_BEHIND = 0.72; // how far from Saturn's middle it hides, in Saturn's radii
const EARTH_BESIDE = 1.5; // where the Earth shines

/**
 * Behind Saturn, with the Sun hidden by the planet and the Earth beside it, as
 * the Cassini spacecraft saw them on 19 July 2013. The farther away, the
 * smaller Saturn gets, while the angle from the Sun to the Earth stays.
 */
function lookBackFrom(toSun: THREE.Vector3, toEarth: THREE.Vector3): Stage['lookBack'] {
  const apart = toSun.angleTo(toEarth);
  const radius = apart / (SUN_BEHIND + EARTH_BESIDE);
  const distance = THREE.MathUtils.clamp(1 / Math.sin(Math.max(radius, 1e-4)), NEAREST_LOOK_BACK, FARTHEST_LOOK_BACK);
  const aside = toEarth.clone().addScaledVector(toSun, -toEarth.dot(toSun)).normalize();
  // From there, Saturn's middle is away from the Sun on the Earth's side
  const toSaturn = toSun.clone().addScaledVector(aside, Math.tan(SUN_BEHIND / distance)).normalize();
  return { direction: toSaturn.negate(), distance };
}
