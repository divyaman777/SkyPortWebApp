/** From the pad to stage separation, and the ship's own way up. */

import { airAt } from './air.mjs';
import { BOOSTER, ORBIT, PAD, RAPTOR, RAPTOR_VACUUM, SATELLITES, SHIP, STANDS_AT, TIMES } from './facts.mjs';
import { add, clamp, compass, cross, DEG, dot, EARTH, fly, groundPoint, length, mix, orbitOf, placeOf, scale, smooth, solve, throughAir, toGround, toStars, unit, across } from './motion.mjs';

const G0 = 9.80665;
/** The point of each vehicle whose path is computed, metres above its engines: near its centre of mass when almost empty. */
export const BALANCE = { booster: 30, ship: 22 };
const NOZZLE = Math.PI * (RAPTOR.exitDiameter / 2) ** 2;

/** Newtons of one engine. Air pressure takes some of it away. */
export const raptorThrust = (throttle, pressure) => Math.max(0, throttle * RAPTOR.flow * RAPTOR.vacuumImpulse * G0 - (throttle > 0 ? pressure * NOZZLE : 0));
export const vacuumRaptorThrust = throttle => throttle * RAPTOR_VACUUM.flow * RAPTOR_VACUUM.vacuumImpulse * G0;

export const heightOf = ({ r, time }) => placeOf(toGround(r, time)).height;

/** Drag of a slender body, nose first, by Mach number: typical of large rockets. */
const NOSE_FIRST = [[0, 0.28], [0.7, 0.29], [0.95, 0.42], [1.1, 0.52], [1.5, 0.46], [2.5, 0.32], [4, 0.24], [7, 0.2], [30, 0.2]];
export function fromTable(table, x) {
  const k = Math.max(1, table.findIndex(([at]) => at >= x));
  const [[x0, y0], [x1, y1]] = [table[k - 1], table[k]];
  return mix(y0, y1, clamp((x - x0) / (x1 - x0), 0, 1));
}
const FRONT = Math.PI * BOOSTER.radius ** 2;

export function dragOn(state, table, area) {
  const wind = throughAir(state.r, state.v);
  const speed = length(wind);
  const { density, pressure, sound } = airAt(heightOf(state));
  const push = 0.5 * density * speed ** 2;
  return { force: scale(unit(wind), -push * area * fromTable(table, speed / sound)), pressure, push, mach: speed / sound, wind };
}

// ─── The full stack ──────────────────────────────────────────

const pad = groundPoint(PAD.lat, PAD.lon, 1 + STANDS_AT + BALANCE.booster);
export const padAxes = compass(PAD.lat, PAD.lon);
export const MASS_AT_LIFTOFF = BOOSTER.propellant + BOOSTER.assumed.dry + SHIP.propellant + SHIP.assumed.dry + SATELLITES * SHIP.assumed.satellite;

const TILT_FROM = 9; // seconds: clear of the tower first
const TILT_TO = 24;
/** All engines but these stop two seconds before the ship lights its own. */
export const CENTRE_ENGINES = 5;
const HOLDING = 0.6; // throttle of those that keep burning

/**
 * Throttle of the 33 engines. They ease off around the greatest air pressure, as every large
 * rocket does, and near the end so that nothing on board weighs more than about three times as much.
 */
const stackThrottle = (time, dip) => 1 - dip * smooth(time, 34, 46) * (1 - smooth(time, 62, 76)) - 0.14 * smooth(time, 112, 134);
export const stackEngines = time => (time < TIMES.meco ? { count: BOOSTER.engines, throttle: null } : { count: CENTRE_ENGINES, throttle: HOLDING });

/** @param plan tilt: radians off the vertical when it begins to follow its own path; heading: degrees; dip: of the throttle */
export function flyStack({ tilt, heading, dip }, log = null) {
  const start = { time: 0, r: pad, v: cross([0, 0, EARTH.spin], pad), mass: MASS_AT_LIFTOFF };
  const { east, north, up } = padAxes;
  const away = add(scale(east, Math.sin(heading * DEG)), north, Math.cos(heading * DEG));
  const axisAt = state => {
    if (state.time <= TILT_TO) {
      const lean = tilt * smooth(state.time, TILT_FROM, TILT_TO);
      return toStars(add(scale(up, Math.cos(lean)), away, Math.sin(lean)), state.time);
    }
    return unit(throughAir(state.r, state.v));
  };
  const engines = state => {
    const { count, throttle } = stackEngines(state.time);
    return { count, throttle: throttle ?? stackThrottle(state.time, dip) };
  };
  const forces = state => {
    const air = dragOn(state, NOSE_FIRST, FRONT);
    const { count, throttle } = engines(state);
    const thrust = count * raptorThrust(throttle, air.pressure);
    return { push: scale(add(scale(axisAt(state), thrust), air.force), 1 / state.mass), flow: count * throttle * RAPTOR.flow };
  };
  const record = log && (state => log({ ...state, axis: axisAt(state), ...engines(state), felt: length(forces(state).push) }));
  // The engines change all at once, so no step may reach across that moment
  const cutoff = fly(start, forces, TIMES.meco, 0.1, record);
  return { end: fly(cutoff, forces, TIMES.hotStaging, 0.1, record), axisAt };
}

export function greatestPush(plan) {
  let most = { push: 0, time: 0 };
  flyStack(plan, state => { const { push } = dragOn(state, NOSE_FIRST, FRONT); if (push > most.push) most = { push, time: state.time }; });
  return most;
}

// ─── The ship's way up ───────────────────────────────────────

const STAGES_APART = BOOSTER.length - BALANCE.booster + BALANCE.ship;
/** It lights three engines of each kind. */
export function shipAfterStaging(stack, axis) {
  return { time: stack.time, r: add(stack.r, axis, STAGES_APART), v: stack.v, mass: SHIP.propellant + SHIP.assumed.dry + SATELLITES * SHIP.assumed.satellite };
}
const RAMP = 1.5; // seconds until an engine gives its full thrust
export const shipThrust = (throttle, pressure) => 3 * raptorThrust(throttle, pressure) + 3 * vacuumRaptorThrust(throttle);
export const shipFlow = throttle => 3 * throttle * (RAPTOR.flow + RAPTOR_VACUUM.flow);

/** The tangent of its pitch falls evenly: the way up that costs the least propellant. */
export function flyShipUp(start, startAxis, { pitch, fall, throttle, yaw = 0 }, log = null) {
  const axisAt = state => {
    const upward = unit(state.r);
    const forward = unit(across(state.v, upward));
    const side = cross(forward, upward);
    const seconds = state.time - TIMES.hotStaging;
    const wanted = unit(add(add(forward, upward, pitch - fall * seconds), side, yaw));
    const share = smooth(seconds, 3, 22);
    return share >= 1 ? wanted : unit(add(scale(startAxis, 1 - share), wanted, share));
  };
  const level = time => throttle * smooth(time - TIMES.hotStaging, -0.4, RAMP);
  const forces = state => {
    const air = dragOn(state, NOSE_FIRST, FRONT);
    const k = level(state.time);
    return { push: scale(add(scale(axisAt(state), shipThrust(k, air.pressure)), air.force), 1 / state.mass), flow: shipFlow(k) };
  };
  const record = log && (state => log({ ...state, axis: axisAt(state), throttle: level(state.time), felt: length(forces(state).push) }));
  return fly(start, forces, TIMES.seco, 0.25, record);
}

/** The path up ends below orbit on purpose: without the second burn, the ship would come down by itself. */
const PERIGEE_AT_CUTOFF = -40e3;
const middleOfInsertion = (TIMES.insertionStart + TIMES.insertionEnd) / 2;

/** Height, climb and speed on the way to that apogee, this many seconds before it. */
function onTheWayUp(perigee, apogee, before) {
  const [low, high] = [EARTH.equator + perigee, EARTH.equator + apogee];
  const [a, e] = [(low + high) / 2, (high - low) / (high + low)];
  const mean = Math.PI - before * Math.sqrt(EARTH.mu / a ** 3);
  let eccentric = mean;
  for (let k = 0; k < 20; k++) eccentric -= (eccentric - e * Math.sin(eccentric) - mean) / (1 - e * Math.cos(eccentric));
  const distance = a * (1 - e * Math.cos(eccentric));
  return { distance, climb: (Math.sqrt(EARTH.mu * a) * e * Math.sin(eccentric)) / distance, level: Math.sqrt(EARTH.mu * a * (1 - e * e)) / distance };
}

export const solveShipUp = (start, axis, guess = [0.45, 0.0016, 0.97, 0]) => {
  const wish = onTheWayUp(PERIGEE_AT_CUTOFF, ORBIT.apogee, middleOfInsertion - TIMES.seco);
  const [pitch, fall, throttle, yaw] = solve(([pitch, fall, throttle, yaw]) => {
    const end = flyShipUp(start, axis, { pitch, fall, throttle, yaw });
    const up = unit(end.r);
    return [(length(end.r) - wish.distance) / 100, (dot(end.v, up) - wish.climb) * 2, (length(across(end.v, up)) - wish.level) * 2, (orbitOf(end).inclination - ORBIT.inclination) * 100];
  }, guess, [1e-4, 1e-6, 1e-5, 1e-4], { name: 'way up', small: 0.02 });
  return { pitch, fall, throttle, yaw };
};
