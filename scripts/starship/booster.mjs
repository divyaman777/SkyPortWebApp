/** Super Heavy's way back: turn around, burn towards home, fall, and stop between the arms of the tower. */

import { BALANCE, CENTRE_ENGINES, dragOn, flyStack, fromTable, greatestPush, heightOf, padAxes, raptorThrust } from './ascent.mjs';
import { airAt } from './air.mjs';
import { BOOSTER, PAD, RAPTOR, TIMES } from './facts.mjs';
import { across, add, clamp, cross, DEG, dot, fly, groundPoint, length, mix, scale, smooth, solve, throughAir, toGround, toStars, turned, unit } from './motion.mjs';

const FRONT = Math.PI * BOOSTER.radius ** 2;
/** What meets the wind on the way down: the engines, three grid fins, and part of its side, because it leans to steer. Assumed so that it arrives at about 1,250 km/h. */
const FALLING = FRONT * 1.9;
/** Engines first: a blunt body. */
const ENGINES_FIRST = [[0, 0.85], [0.7, 0.92], [0.95, 1.2], [1.2, 1.42], [2, 1.38], [3, 1.3], [5, 1.25], [30, 1.25]];
/** Rails of the catching arms above the ground, and the pins under the grid fins above the engines. */
export const RAIL_AT = 105;
export const PINS_AT = { booster: BOOSTER.length - 7.32, ship: 37 };

/** Engines that burn, by time: SpaceX's own sequence is 33, 5, 33, 13, then 13, 5 and 3 for the landing. */
export function boosterEngines(time) {
  const { hotStaging, boostbackStart, boostbackEnd, boosterLandingBurn, boosterCatch } = TIMES;
  if (time < hotStaging) return null;
  if (time < boostbackStart) return CENTRE_ENGINES;
  if (time < boostbackStart + 1.2) return 13;
  if (time < boostbackEnd - 14) return BOOSTER.engines;
  if (time < boostbackEnd) return 13;
  if (time < boosterLandingBurn) return 0;
  if (time < boosterLandingBurn + SLOWING) return 12; // one of the 13 did not relight on Flight 16
  if (time < boosterLandingBurn + SLOWING + 2.5) return 5;
  return time < boosterCatch ? 3 : 0;
}
const SLOWING = 7.5;

const TURN = 11; // seconds for the turn-around
/** As low as the engines go. Assumed. */
const LOWEST = 0.4;

/**
 * The ship lights its engines while it still stands on the booster, and their jets push the booster back.
 * Assumed: at first half of the thrust, the other half leaves through the open ring; less as they part.
 */
const PUSHED_BACK = { thrust: 7.2e6, seconds: 1.6 };
const pushFromShip = time => {
  const seconds = time - TIMES.hotStaging;
  return PUSHED_BACK.thrust * smooth(seconds, -0.4, 0.8) * Math.exp(-((Math.max(0, seconds) / PUSHED_BACK.seconds) ** 2));
};

/**
 * @param plan throttle; climb: how far above the horizon the nose points during the burn home, radians;
 *   side: a little to the left or right
 */
export function flyBoosterBack(start, startAxis, { throttle, climb, side }, until, log = null) {
  const upAt = state => unit(state.r);
  const homeAt = state => {
    const up = upAt(state);
    const pad = toStars(groundPoint(PAD.lat, PAD.lon, 0), state.time);
    const home = unit(across(add(pad, state.r, -1), up));
    return add(home, cross(home, up), side);
  };
  const axisAt = state => {
    const up = upAt(state);
    const seconds = state.time - start.time;
    const homeward = unit(add(scale(homeAt(state), Math.cos(climb)), up, Math.sin(climb)));
    if (state.time < TIMES.boostbackEnd) {
      // Over the top: the nose goes up and round, never down
      const angle = Math.acos(clamp(dot(startAxis, homeward), -1, 1));
      const about = unit(cross(startAxis, up));
      const way = dot(cross(startAxis, homeward), about) >= 0 ? angle : 2 * Math.PI - angle;
      const share = smooth(seconds, 1, TURN);
      return share >= 1 ? homeward : unit(turned(startAxis, about, way * share));
    }
    // Then upright, engines towards the wind
    const fallen = smooth(state.time, TIMES.boostbackEnd + 4, TIMES.boostbackEnd + 45);
    const wind = scale(unit(throughAir(state.r, state.v)), -1);
    const upright = unit(add(scale(up, 1.2), wind, smooth(state.time, TIMES.boostbackEnd + 60, TIMES.boostbackEnd + 100)));
    const about = unit(cross(homeward, up));
    const angle = Math.acos(clamp(dot(homeward, upright), -1, 1));
    return unit(turned(homeward, about, angle * fallen));
  };
  const engines = state => {
    const count = boosterEngines(state.time);
    return { count, throttle: count === 0 ? 0 : state.time < TIMES.boostbackStart ? LOWEST : throttle };
  };
  const forces = state => {
    const air = dragOn(state, ENGINES_FIRST, mix(FRONT, FALLING, smooth(state.time, TIMES.boostbackEnd, TIMES.boostbackEnd + 60)));
    const { count, throttle: level } = engines(state);
    return { push: scale(add(scale(axisAt(state), count * raptorThrust(level, air.pressure) - pushFromShip(state.time)), air.force), 1 / state.mass), flow: count * level * RAPTOR.flow };
  };
  const record = log && (state => log({ ...state, axis: axisAt(state), ...engines(state), felt: length(forces(state).push) }));
  const marks = [TIMES.boostbackStart, TIMES.boostbackStart + 1.2, TIMES.boostbackEnd - 14, TIMES.boostbackEnd, until].filter(t => t > start.time && t <= until);
  return marks.reduce((state, mark) => fly(state, forces, mark, 0.2, record), start);
}

/** East, north and up of the pad, metres, and the same of the speed over the ground. */
export function fromPad(state) {
  const { east, north, up } = padAxes;
  const p = add(toGround(state.r, state.time), groundPoint(PAD.lat, PAD.lon, 1), -1);
  const v = toGround(throughAir(state.r, state.v), state.time);
  return { at: [dot(p, east), dot(p, north), dot(p, up)], speed: [dot(v, east), dot(v, north), dot(v, up)] };
}

/** Where the landing burn begins: a little out to sea, so that a booster without engines falls into the water. */
const OFFSHORE = { distance: 420, bearing: 118 };
const LANDING_FROM = 1_600;

export function solveBoostback(start, axis, guess = [0.6, 0.1, 0]) {
  const [throttle, climb, side] = solve(([throttle, climb, side]) => {
    const { at } = fromPad(flyBoosterBack(start, axis, { throttle, climb, side }, TIMES.boosterLandingBurn));
    return [(at[0] - OFFSHORE.distance * Math.sin(OFFSHORE.bearing * DEG)) / 20, (at[1] - OFFSHORE.distance * Math.cos(OFFSHORE.bearing * DEG)) / 20, (at[2] - LANDING_FROM) / 20];
  }, guess, [1e-4, 1e-4, 1e-4], { name: 'boostback' });
  return { throttle, climb, side };
}

/**
 * The landing burn, worked out backwards: which thrust makes it stop exactly at the arms? It slows hard on
 * many engines first and glides in on three. Returns samples in the axes of the pad.
 */
export function landBooster(start) {
  const { boosterLandingBurn: from, boosterCatch: until } = TIMES;
  const { at, speed } = fromPad(start);
  const seconds = until - from;
  const target = [0, 0, RAIL_AT - PINS_AT.booster + BALANCE.booster];
  const DT = 0.05;
  const steps = Math.round(seconds / DT);
  const shape = (t, hard, soft) => mix(hard * smooth(t, 0, 1.2), soft, smooth(t, SLOWING - 1, SLOWING + 1.5));
  const run = (hard, soft, log = null) => {
    let [h, v] = [at[2], speed[2]];
    for (let k = 0; k < steps; k++) {
      const a = shape((k + 0.5) * DT, hard, soft);
      log?.({ t: k * DT, h, v, a });
      h += v * DT + (a * DT * DT) / 2;
      v += a * DT;
    }
    log?.({ t: seconds, h, v, a: soft });
    return [h - target[2], v];
  };
  const [hard, soft] = solve(([hard, soft]) => { const [h, v] = run(hard, soft); return [h, v * 5]; }, [40, 1.5], [1e-3, 1e-3], { name: 'landing of the booster' });
  // Sideways it does the same, and ends upright
  const sideways = (x0, v0) => {
    const accelerate = (t, first, then) => mix(first * smooth(t, 0, 1.2), then, smooth(t, SLOWING - 1, SLOWING + 1.5)) * (1 - smooth(t, seconds - 5, seconds - 0.5));
    const go = (first, then, log = null) => {
      let [x, v] = [x0, v0];
      for (let k = 0; k <= steps; k++) {
        const a = accelerate(Math.min(seconds, (k + 0.5) * DT), first, then);
        log?.push([x, v, a]);
        if (k === steps) break;
        x += v * DT + (a * DT * DT) / 2;
        v += a * DT;
      }
      return [x, v * 5];
    };
    const [first, then] = solve(([first, then]) => go(first, then), [-v0 / SLOWING, 0], [1e-3, 1e-3], { name: 'sideways' });
    const path = [];
    go(first, then, path);
    return path;
  };
  const [east, north] = [sideways(at[0], speed[0]), sideways(at[1], speed[1])];
  const samples = [];
  let mass = start.mass;
  run(hard, soft, ({ t, h, v, a }) => {
    const k = Math.round(t / DT);
    const [[x, ve, ae], [y, vn, an]] = [east[k], north[k]];
    const { density, sound } = airAt(h);
    const fast = Math.hypot(ve, vn, v);
    const drag = (0.5 * density * fast * FALLING * fromTable(ENGINES_FIRST, fast / sound)) / mass;
    const push = [ae + drag * ve, an + drag * vn, a + 9.79 + drag * v];
    const force = Math.hypot(...push) * mass;
    const count = boosterEngines(from + Math.min(t, seconds - 1e-3));
    const throttle = (force / count + airAt(h).pressure * Math.PI * (RAPTOR.exitDiameter / 2) ** 2) / (RAPTOR.flow * RAPTOR.vacuumImpulse * 9.80665);
    samples.push({ time: from + t, at: [x, y, h], speed: [ve, vn, v], axis: unit(push), count, throttle, mass, felt: Math.hypot(ae, an, a + 9.79) });
    mass -= count * throttle * RAPTOR.flow * DT;
  });
  return { samples, hard, soft, left: mass - BOOSTER.assumed.dry };
}

/** Height at the end of the burn home, read from the display of SpaceX's broadcast: 86 km, 182 s after liftoff. */
const HEIGHT_AFTER_BOOSTBACK = 86e3;
export const HEADING = 106.9; // degrees through the air; the turning Earth makes it 106.0 in the plane of the orbit

/** How far to lean and how much to ease the engines, so that the greatest air pressure and the burn home fit what is known. */
export function solveStack(shipMass) {
  const partOf = ([dip, tilt]) => {
    const plan = { dip, tilt, heading: HEADING };
    const { end, axisAt } = flyStack(plan);
    const axis = axisAt(end);
    const booster = { ...end, mass: end.mass - shipMass };
    return { plan, end, axis, booster, back: solveBoostback(booster, axis, [0.42, -0.15, 0.003]) };
  };
  const found = solve(x => {
    const { plan, booster, axis, back } = partOf(x);
    return [greatestPush(plan).time - TIMES.maxQ, (heightOf(flyBoosterBack(booster, axis, back, TIMES.boostbackEnd)) - HEIGHT_AFTER_BOOSTBACK) / 1e3];
  }, [0.2, 0.09], [0.01, 0.003], { small: 0.12, tries: 8, name: 'stack' });
  return partOf(found);
}
