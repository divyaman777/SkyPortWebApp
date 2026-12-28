/**
 * Works out the path of Starship Flight 16 and writes it to public/data/starship-flight-16.json.
 *
 *   node scripts/build-starship-flight.mjs
 *
 * The times are SpaceX's. The path between them is computed: see scripts/starship/facts.mjs for what is
 * known and what is assumed. No network access, and the same result every time.
 *
 * Every track is in the axes of the launch pad: metres, x to the east, y up, z to the south, on the round
 * Earth that SkyPort draws. `turn` turns the vehicle's own axes (y: nose, x: the side with the tiles).
 */

import { writeFileSync } from 'node:fs';
import { BALANCE, flyShipUp, flyStack, padAxes, shipAfterStaging, solveShipUp } from './starship/ascent.mjs';
import { boosterEngines, flyBoosterBack, landBooster, solveStack } from './starship/booster.mjs';
import { ORBIT, LIFTOFF, PAD, SATELLITES, SHIP, TILES_FACE, TIMES, BOOSTER } from './starship/facts.mjs';
import { across, add, compass, cross, DEG, dot, groundPoint, length, orbitOf, placeOf, scale, smooth, throughAir, toGround, turned, unit } from './starship/motion.mjs';
import { airForces, attackAt, coast, deorbit, enter, insertion, landShip, shipEngines, solveHome } from './starship/ship.mjs';

const OUT = new URL('../public/data/starship-flight-16.json', import.meta.url);
const EARTH_RADIUS = 6_371_000; // SkyPort's Earth
const GROUND = 1; // the pad above the sea, metres
const { east, north, up } = padAxes;

// ─── From the true Earth to SkyPort's ────────────────────────

const inPadAxes = a => [dot(a, east), dot(a, up), -dot(a, north)];
/** Same latitude, longitude and height, on a sphere. */
function placeOnSphere(ground) {
  const { lat, lon, height } = placeOf(ground);
  const [x, y, z] = inPadAxes(scale(compass(lat, lon).up, EARTH_RADIUS + height - GROUND));
  return [x, y - EARTH_RADIUS, z];
}
const fromPadAxes = ([e, n, u]) => add(add(add(groundPoint(PAD.lat, PAD.lon, GROUND), east, e), north, n), up, u);

// ─── Which way it points ─────────────────────────────────────

/** Quaternion that turns y to the nose and x to the belly. */
function turnOf(nose, belly) {
  const y = unit(nose);
  const x = unit(across(belly, y));
  const z = cross(x, y);
  const [m00, m11, m22] = [x[0], y[1], z[2]];
  const trace = m00 + m11 + m22;
  const q = trace > 0
    ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + trace]
    : m00 > m11 && m00 > m22
      ? [1 + m00 - m11 - m22, y[0] + x[1], z[0] + x[2], y[2] - z[1]]
      : m11 > m22
        ? [y[0] + x[1], 1 + m11 - m00 - m22, z[1] + y[2], z[0] - x[2]]
        : [z[0] + x[2], z[1] + y[2], 1 + m22 - m00 - m11, x[1] - y[0]];
  return scale4(q, 1 / Math.hypot(...q));
}
const scale4 = (q, k) => q.map(v => v * k);

/** Carries the belly along while the nose turns, without rolling. */
function carried(belly, from, to) {
  const axis = cross(from, to);
  const sine = length(axis);
  return sine < 1e-9 ? belly : unit(across(turned(belly, scale(axis, 1 / sine), Math.atan2(sine, dot(from, to))), to));
}
const facing = direction => add(scale(east, Math.sin(direction * DEG)), north, Math.cos(direction * DEG));
const bellyOnPad = facing(TILES_FACE);

// ─── Recording ───────────────────────────────────────────────

/** Collects states and keeps one every `every` seconds, and always the first and the last. */
class Track {
  samples = [];
  /** @param sample { time, ground, speed, nose, belly, throttle, propellant, mass, felt } in the frame of the ground */
  add(sample) { this.samples.push(sample); }
  thinned(everyAt) {
    const kept = [];
    for (const [k, sample] of this.samples.entries()) {
      const last = kept.at(-1);
      if (last && sample.time - last.time < 1e-6) { kept[kept.length - 1] = sample; continue; }
      if (!last || k === this.samples.length - 1 || sample.time - last.time >= everyAt(sample.time) - 1e-3) kept.push(sample);
    }
    return kept;
  }
}

const EPSILON = 0.01;
const G0 = 9.80665;
const round = (value, digits) => Number(value.toFixed(digits));
function written(samples) {
  const track = { time: [], at: [], speed: [], turn: [], throttle: [], propellant: [], mass: [], felt: [] };
  let previous = null;
  for (const { time, ground, speed, nose, belly, throttle, propellant, mass, felt = 0 } of samples) {
    const at = placeOnSphere(ground);
    const next = placeOnSphere(add(ground, speed, EPSILON));
    const digits = Math.hypot(...at) > 200e3 ? 1 : 2;
    let turn = turnOf(inPadAxes(nose), inPadAxes(belly));
    if (previous && turn.reduce((sum, v, i) => sum + v * previous[i], 0) < 0) turn = scale4(turn, -1);
    previous = turn;
    track.time.push(round(time, 2));
    track.at.push(...at.map(v => round(v, digits)));
    track.speed.push(...at.map((v, i) => round((next[i] - v) / EPSILON, 2)));
    track.turn.push(...turn.map(v => round(v, 5)));
    track.throttle.push(round(throttle, 3));
    track.propellant.push(Math.round(propellant / 1000));
    track.mass.push(round(mass / 1000, 1));
    track.felt.push(round(felt / G0, 3));
  }
  return track;
}
const onGround = ({ r, v, time }) => ({ ground: toGround(r, time), speed: toGround(throughAir(r, v), time) });

// ─── The flight ──────────────────────────────────────────────

const shipMass = SHIP.propellant + SHIP.assumed.dry + SATELLITES * SHIP.assumed.satellite;
const { plan, end: staging, axis: stagingAxis, booster: boosterStart, back } = solveStack(shipMass);

const stack = new Track();
let [nose, belly] = [up, bellyOnPad];
const point = (axis, time) => { const next = unit(toGround(axis, time)); belly = carried(belly, nose, next); nose = next; return { nose, belly }; };
flyStack(plan, s => stack.add({ time: s.time, ...onGround(s), ...point(s.axis, s.time), throttle: s.throttle, propellant: s.mass - shipMass - BOOSTER.assumed.dry, mass: s.mass, felt: s.felt }));
const atStaging = { nose, belly };

// Super Heavy goes home
const boosterWay = [];
const boosterEnd = flyBoosterBack(boosterStart, stagingAxis, back, TIMES.boosterLandingBurn, s => boosterWay.push({ time: s.time, ...onGround(s), ...point(s.axis, s.time), throttle: s.throttle, mass: s.mass, felt: s.felt }));
const boosterLanding = landBooster(boosterEnd);
const inPlace = ([e, n, u]) => add(add(scale(east, e), north, n), up, u);
const falls = nose;
for (const s of boosterLanding.samples) {
  // The engines need a moment before they decide where it points
  const share = smooth(s.time, TIMES.boosterLandingBurn + 0.5, TIMES.boosterLandingBurn + 3);
  const axis = add(scale(falls, 1 - share), inPlace(s.axis), share);
  boosterWay.push({ time: s.time, ground: fromPadAxes(s.at), speed: inPlace(s.speed), ...point(axis, 0), throttle: s.throttle, mass: s.mass, felt: s.felt });
}
/** It has to hang in the arms the way it stood on the mount: what is missing, it rolls while it falls. */
const wanted = across(bellyOnPad, nose);
const missing = Math.atan2(dot(cross(belly, wanted), nose), dot(belly, wanted));
const booster = new Track();
for (const s of boosterWay) {
  const rolled = missing * smooth(s.time, TIMES.boostbackEnd + 10, TIMES.boostbackEnd + 90);
  booster.add({ ...s, belly: turned(s.belly, s.nose, rolled), propellant: s.mass - BOOSTER.assumed.dry });
}

// The ship goes on
const ship = new Track();
const shipStart = shipAfterStaging(staging, stagingAxis);
const shipUp = solveShipUp(shipStart, stagingAxis);
({ nose, belly } = atStaging);
const shipPropellant = s => s.mass - shipMass + SHIP.propellant;
const cutoff = flyShipUp(shipStart, stagingAxis, shipUp, s => ship.add({ time: s.time, ...onGround(s), ...point(s.axis, s.time), throttle: s.throttle, propellant: shipPropellant(s), mass: s.mass, felt: s.felt }));
const atCutoff = { nose, belly };

const ahead = [Math.sin(TILES_FACE * DEG), Math.cos(TILES_FACE * DEG)];
const home = solveHome(cutoff, ahead);

/** In orbit it flies nose first with the tiles towards the Earth. For the burn home it turns its tail to the front, and back. */
const TURN_FOR_DEORBIT = [TIMES.deorbitStart - 900, TIMES.deorbitStart - 600];
const TURN_FOR_ENTRY = [TIMES.deorbitEnd + 120, TIMES.deorbitEnd + 420];
const RAISE_FOR_ENTRY = [TIMES.entry - 600, TIMES.entry - 400];
function inOrbit(s) {
  const { ground } = onGround(s);
  const above = unit(ground);
  const forward = unit(across(toGround(s.v, s.time), above));
  const side = cross(forward, above);
  const round = Math.PI * (smooth(s.time, ...TURN_FOR_DEORBIT) - smooth(s.time, ...TURN_FOR_ENTRY));
  const level = add(scale(forward, Math.cos(round)), side, Math.sin(round));
  const raised = attackAt(25) * DEG * smooth(s.time, ...RAISE_FOR_ENTRY);
  return { nose: add(scale(level, Math.cos(raised)), above, Math.sin(raised)), belly: add(scale(above, -Math.cos(raised)), level, Math.sin(raised)) };
}
const SETTLE = [TIMES.seco + 20, TIMES.seco + 160];
function afterCutoff(s) {
  const wish = inOrbit(s);
  const share = smooth(s.time, ...SETTLE);
  if (share >= 1) return wish;
  return { nose: unit(add(scale(atCutoff.nose, 1 - share), wish.nose, share)), belly: unit(add(scale(atCutoff.belly, 1 - share), wish.belly, share)) };
}
const fromOrbit = s => ship.add({ time: s.time, ...onGround(s), ...afterCutoff(s), throttle: s.throttle ?? 0, propellant: 0, mass: s.mass, felt: s.felt });
const orbit = insertion(cutoff, home.perigee, fromOrbit);
const entering = deorbit(coast(orbit.end, TIMES.deorbitStart, fromOrbit), fromOrbit);

function falling(s) {
  const { ground, speed } = onGround(s);
  const wind = unit(speed);
  const { mach } = airForces(s);
  const attack = attackAt(mach) * DEG;
  // Falling straight down there is no "forward" any more: it keeps to the direction that the tower needs
  const own = across(unit(ground), wind);
  const lifting = unit(add(scale(unit(own), 1 - smooth(-mach, -0.75, -0.45)), across(facing(TILES_FACE), wind), smooth(-mach, -0.75, -0.45)));
  const lift = turned(lifting, wind, -s.bank);
  return { ground, speed, nose: add(scale(wind, Math.cos(attack)), lift, Math.sin(attack)), belly: add(scale(wind, Math.sin(attack)), lift, -Math.cos(attack)) };
}
/** It takes a while to roll into the first bank. */
const easeIn = s => ({ ...s, bank: s.bank * smooth(s.time, TIMES.entry, TIMES.entry + 60) });
const lying = enter(entering.end, home, TIMES.shipLandingBurn, s => ship.add({ time: s.time, ...falling(easeIn(s)), throttle: 0, propellant: 0, mass: s.mass, felt: s.felt }));

// The last seconds are worked out on their own; what is left of the difference goes out smoothly
const forward = facing(TILES_FACE);
const sideways = cross(up, forward);
const pad = groundPoint(PAD.lat, PAD.lon, GROUND);
const before = onGround(lying);
const landing = landShip([dot(before.speed, forward), dot(before.speed, up)]);
const seconds = TIMES.shipCatch - TIMES.shipLandingBurn;
const off = add(add(add(before.ground, pad, -1), forward, landing.from.back), up, -landing.from.height);
const drift = scale(sideways, dot(before.speed, sideways));
const placeAt = ({ x, h, t }) => add(add(add(add(pad, forward, x - landing.from.back), up, h + landing.from.height), off, 1 - smooth(t, 0, seconds)), drift, t * (1 - t / seconds) ** 3);
for (const [k, s] of landing.samples.entries()) {
  const ground = placeAt(s);
  const next = landing.samples[k + 1];
  const lean = s.nose * DEG;
  ship.add({
    time: TIMES.shipLandingBurn + s.t, ground, speed: next ? scale(add(placeAt(next), ground, -1), 1 / (next.t - s.t)) : [0, 0, 0],
    nose: add(scale(forward, Math.cos(lean)), up, Math.sin(lean)), belly: add(scale(forward, Math.sin(lean)), up, -Math.cos(lean)), throttle: s.throttle, propellant: 0, mass: s.mass, felt: s.felt,
  });
}

// ─── Writing ─────────────────────────────────────────────────

const boosterEvery = t => (t < TIMES.boostbackEnd + 60 ? 0.5 : t < TIMES.boosterLandingBurn ? 1 : 0.25);
function shipEvery(t) {
  if (t < TIMES.hotStaging + 30) return 0.5;
  if (t < TIMES.seco + 1) return 2;
  if (t < TIMES.seco + 180) return 10;
  if (t < TIMES.insertionStart - 60) return 60;
  if (t < TIMES.insertionEnd + 60) return 2;
  if (t < TIMES.deorbitStart - 960) return 120;
  if (t < TIMES.deorbitStart - 30) return 15;
  if (t < TIMES.deorbitEnd + 30) return 1;
  if (t < TIMES.deorbitEnd + 440) return 15;
  if (t < TIMES.entry) return 20;
  if (t < TIMES.transonic - 60) return 4;
  return t < TIMES.shipLandingBurn ? 1 : 0.2;
}
const steps = (count, from, to) => { const list = []; for (let t = from; t <= to; t += 0.05) { const n = count(t); if (n !== list.at(-1)?.[1]) list.push([round(t, 2), n]); } return list; };

const flight = {
  liftoff: LIFTOFF, pad: PAD, times: TIMES, radius: EARTH_RADIUS, satellites: SATELLITES,
  balance: BALANCE, stagesApart: BOOSTER.length,
  dry: { booster: BOOSTER.assumed.dry / 1000, ship: SHIP.assumed.dry / 1000 },
  engines: {
    booster: [[TIMES.engineStart, BOOSTER.engines], [TIMES.meco, 5], ...steps(t => boosterEngines(t) ?? 5, TIMES.hotStaging, TIMES.boosterCatch + 1).slice(1)],
    ship: [[TIMES.hotStaging, 6], [TIMES.seco, 0], [TIMES.insertionStart, 1], [TIMES.insertionEnd, 0], [TIMES.deorbitStart, 1], [TIMES.deorbitEnd, 0], ...steps(shipEngines, TIMES.shipLandingBurn, TIMES.shipCatch + 1)],
  },
  tracks: { stack: written(stack.thinned(t => (t < 20 ? 0.5 : 1))), booster: written(booster.thinned(boosterEvery)), ship: written(ship.thinned(shipEvery)) },
};
writeFileSync(OUT, `${JSON.stringify(flight)}\n`);

const o = orbitOf(orbit.end);
console.log(`Orbit ${(o.perigee / 1e3).toFixed(0)} x ${(o.apogee / 1e3).toFixed(0)} km at ${o.inclination.toFixed(2)} degrees (published: ${ORBIT.perigee / 1e3} x ${ORBIT.apogee / 1e3} at ${ORBIT.inclination})`);
console.log(`Booster rolls ${(missing / DEG).toFixed(1)} degrees on its way down; ${(boosterLanding.left / 1e3).toFixed(0)} t left. Ship: ${length(off).toFixed(2)} m between the fall and the landing`);
for (const [name, track] of Object.entries(flight.tracks)) console.log(name, track.time.length, 'samples');
