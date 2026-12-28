/** The ship from its second burn to the arms of the tower: once a day around the Earth, and home through the air. */

import { airAt } from './air.mjs';

import { ORBIT, RAPTOR, SHIP, TIMES } from './facts.mjs';
import { BALANCE, heightOf, raptorThrust } from './ascent.mjs';
import { fromPad, PINS_AT, RAIL_AT } from './booster.mjs';
import { across, add, cross, DEG, dot, fly, length, mix, orbitOf, scale, smooth, solve, throughAir, unit } from './motion.mjs';

const nothing = () => ({ push: [0, 0, 0], flow: 0 });
/** What someone on board feels: every push but that of gravity, m/s². */
const feltFrom = (forces, state) => length(forces(state).push);

/** One sea-level engine, along the flight or against it. */
const burn = (direction, throttle) => state => ({ push: scale(unit(state.v), (direction * raptorThrust(throttle, 0)) / state.mass), flow: throttle * RAPTOR.flow });

/** @param perigee metres; a few kilometres change where the ship is a day later */
export function insertion(cutoff, perigee = ORBIT.perigee, log = null) {
  const before = fly(cutoff, nothing, TIMES.insertionStart, 1, log && (s => log({ ...s, throttle: 0 })));
  const go = (throttle, note = null) => fly(before, burn(1, throttle), TIMES.insertionEnd, 0.5, note);
  const [throttle] = solve(([k]) => [(orbitOf(go(k)).perigee - perigee) / 1e3], [0.6], [1e-3], { name: 'insertion' });
  return { throttle, end: go(throttle, log && (s => log({ ...s, throttle, felt: feltFrom(burn(1, throttle), s) }))) };
}

const BURNT_TO_COME_HOME = 4_000;
/** The satellites leave one after the other; their pushes are too small to matter for the path. */
export function coast(orbit, until, log = null) {
  const lighter = { ...orbit };
  const early = fly(lighter, nothing, TIMES.deployEnd, 5, log);
  return fly({ ...early, mass: SHIP.assumed.dry + SHIP.assumed.forLanding + BURNT_TO_COME_HOME }, nothing, until, 15, log);
}

const ENTRY_HEIGHT = 100e3;
export function deorbit(orbit, log = null) {
  const go = (throttle, note = null, noteCoast = null) => fly(fly(orbit, burn(-1, throttle), TIMES.deorbitEnd, 0.5, note), nothing, TIMES.entry, 5, noteCoast);
  const [throttle] = solve(([k]) => [(heightOf(go(k)) - ENTRY_HEIGHT) / 1e3], [0.5], [1e-3], { name: 'deorbit' });
  return { throttle, end: go(throttle, log && (s => log({ ...s, throttle, felt: feltFrom(burn(-1, throttle), s) })), log && (s => log({ ...s, throttle: 0 }))) };
}

// ─── Through the air ─────────────────────────────────────────

/** Angle between the hull and the wind, degrees, by Mach number. It comes in belly first. */
export const attackAt = mach => mix(84, 62, smooth(mach, 0.8, 4));
/** A round hull across the wind, as Newton would have it: good at high speed; below that of sound a cylinder has about the same. */
const ACROSS = 1.25;
export function airForces(state) {
  const wind = throughAir(state.r, state.v);
  const speed = length(wind);
  const { density, sound } = airAt(heightOf(state));
  const attack = attackAt(speed / sound) * DEG;
  const push = (0.5 * density * speed ** 2 * SHIP.assumed.side * ACROSS) / state.mass;
  return { wind, speed, mach: speed / sound, density, drag: push * Math.sin(attack) ** 3, lift: push * Math.sin(attack) ** 2 * Math.cos(attack) };
}

/**
 * Falls through the air with its lift tilted to the side.
 * @param plan early, late: bank in radians before and after the hottest part; flat: how well it brakes below the speed of sound
 */
export function enter(start, { early, late, flat }, until, log = null) {
  const bankAt = ({ time }, mach) => mix(early, late, smooth(time - TIMES.entry, 300, 1000)) * smooth(mach, 0.7, 1.1);
  const forces = state => {
    const { wind, mach, drag, lift } = airForces(state);
    const ahead = unit(wind);
    const up = unit(across(state.r, ahead));
    const side = cross(ahead, up);
    const bank = bankAt(state, mach);
    const lifting = add(scale(up, Math.cos(bank)), side, Math.sin(bank));
    return { push: scale(add(scale(ahead, -drag), lifting, lift), mix(flat, 1, smooth(mach, 0.8, 1.2))), flow: 0 };
  };
  return fly(start, forces, until, 0.5, log && (s => log({ ...s, throttle: 0, bank: bankAt(s, airForces(s).mach), felt: feltFrom(forces, s) })));
}

// ─── Flip and catch ──────────────────────────────────────────

const LYING = 6; // degrees of the nose above the horizon while it falls flat
export function shipEngines(time) {
  if (time < TIMES.shipLandingBurn || time >= TIMES.shipCatch) return 0;
  return time < TIMES.twoEngines ? 3 : time < TIMES.oneEngine ? 2 : 1;
}

/**
 * The last 18 seconds, in the plane that the nose turns in. It swings upright, leans back a little to stop its
 * drift, and has no speed left at the end. What it needs for that decides where the burn must begin.
 * @param speed [ahead, up] in metres per second at the start
 */
export function landShip(speed) {
  const { shipLandingBurn: from, shipFlip, shipCatch: until } = TIMES;
  const [DT, seconds] = [0.02, until - from];
  const mass0 = SHIP.assumed.dry + SHIP.assumed.forLanding;
  const noseAt = (t, back) => LYING + (90 + back - LYING) * smooth(t, shipFlip - from, shipFlip - from + 5.5) - back * smooth(t, 9, 15.5);
  const run = (level, back, log = null) => {
    let [x, h, vx, vh, mass] = [0, 0, speed[0], speed[1], mass0];
    const steps = Math.round(seconds / DT);
    for (let k = 0; k <= steps; k++) {
      const t = k * DT;
      const count = shipEngines(from + Math.min(t, seconds - 1e-3));
      const nose = noseAt(t, back) * DEG;
      // The same push from fewer engines, until just before the end
      const push = level * smooth(t, 0, 1.1) * mix(1, 0.72, smooth(t, 8, 12)) * mix(1, 0.96, smooth(t, 16, seconds));
      const [ax, ah] = [Math.cos(nose), Math.sin(nose)];
      const across = -(vx * -ah + vh * ax); // speed of the air onto the belly
      const drag = (0.5 * 1.18 * across * Math.abs(across) * SHIP.assumed.side * ACROSS) / mass;
      const [fx, fh] = [(push / mass) * ax - drag * ah, (push / mass) * ah + drag * ax - 9.79];
      log?.({ t, x, h, vx, vh, nose: nose / DEG, count, throttle: count ? (push / count / 9.80665 + 101_325 * Math.PI * (RAPTOR.exitDiameter / 2) ** 2 / 9.80665) / (RAPTOR.flow * RAPTOR.vacuumImpulse) : 0, mass, felt: Math.hypot(fx, fh + 9.79) });
      x += vx * DT; h += vh * DT; vx += fx * DT; vh += fh * DT;
      mass -= (push / (330 * 9.80665)) * DT;
    }
    return { x, h, vx, vh };
  };
  const [level, back] = solve(([level, back]) => { const { vx, vh } = run(level * 1e6, back); return [vx * 5, vh * 5]; }, [3.2, 12], [1e-3, 1e-2], { name: 'landing of the ship' });
  const samples = [];
  const { x, h } = run(level * 1e6, back, s => samples.push(s));
  return { samples, level, back, from: { back: x, height: RAIL_AT - PINS_AT.ship + BALANCE.ship - h } };
}

/** Steers the whole way home so that the landing burn begins at the right place and at the right time. */
export function solveHome(cutoff, ahead) {
  const start = perigee => deorbit(coast(insertion(cutoff, perigee * 1e3).end, TIMES.deorbitStart)).end;
  let goal = { back: 240, height: 700 };
  let plan = [1.45, 1.05, 266.4, 0.8];
  for (let round = 0; round < 4; round++) {
    plan = solve(([early, late, perigee, flat]) => {
      const high = enter(start(perigee), { early, late, flat }, TIMES.transonic);
      const { at } = fromPad(enter(high, { early, late, flat }, TIMES.shipLandingBurn));
      return [(airForces(high).mach - 1.2) * 20, (at[0] + goal.back * ahead[0]) / 200, (at[1] + goal.back * ahead[1]) / 200, (at[2] - goal.height) / 100];
    }, plan, [1e-4, 1e-4, 1e-3, 1e-3], { name: 'way home', small: 0.01, most: [0.06, 0.06, 1, 0.1] });
    const [early, late, perigee, flat] = plan;
    const { speed } = fromPad(enter(start(perigee), { early, late, flat }, TIMES.shipLandingBurn));
    goal = landShip([speed[0] * ahead[0] + speed[1] * ahead[1], speed[2]]).from;
  }
  const [early, late, perigee, flat] = plan;
  return { early, late, flat, perigee: perigee * 1e3 };
}
