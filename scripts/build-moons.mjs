#!/usr/bin/env node
/**
 * Fits the orbits of the major moons to JPL Horizons, 1950 to 2080, and records
 * the largest error over that whole time. Earth's Moon and Jupiter's four big
 * moons are not here: astronomy-engine already has precise theories for them.
 *
 * Output: public/data/solar/moons.json
 *   { source, from, to, orbits: { [id]: MoonOrbit & { worstDeg, rmsDeg } } }
 *   Errors are angles seen from the planet.
 *
 * Usage: node scripts/build-moons.mjs
 */

import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { moonOffset } from '../lib/moon-orbit.mjs';
import { dayOf, vectors } from './solar/horizons.mjs';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar', 'moons.json');
const FROM = '1950-01-01';
const TO = '2080-01-01';
const MAX_WAVES = 5;
const GOOD_ENOUGH_DEG = 0.15;

/** [id, Horizons id, planet's Horizons id] */
const MOONS = [
  ['phobos', '401', '499'], ['deimos', '402', '499'],
  ['mimas', '601', '699'], ['enceladus', '602', '699'], ['tethys', '603', '699'], ['dione', '604', '699'],
  ['rhea', '605', '699'], ['titan', '606', '699'], ['iapetus', '608', '699'],
  ['ariel', '701', '799'], ['umbriel', '702', '799'], ['titania', '703', '799'], ['oberon', '704', '799'], ['miranda', '705', '799'],
  ['triton', '801', '899'], ['charon', '901', '999'],
];

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => a.map(x => x / Math.hypot(...a));

// ─── Parameters as a flat list for the solver ────────────────
// Eccentricity and tilt go in as vectors, which stay smooth near zero.

const pack = o => [
  o.a, o.e * Math.cos(o.peri[0]), o.e * Math.sin(o.peri[0]), o.peri[1],
  o.i * Math.cos(o.node[0]), o.i * Math.sin(o.node[0]), o.node[1],
  o.pole[0], o.pole[1], o.lon[0], o.lon[1], ...o.waves.flat(),
];

function unpack(p) {
  const waves = [];
  for (let k = 11; k < p.length; k += 3) waves.push([p[k], p[k + 1], p[k + 2]]);
  return {
    a: p[0], e: Math.hypot(p[1], p[2]), i: Math.hypot(p[4], p[5]),
    pole: [p[7], p[8]], node: [Math.atan2(p[5], p[4]), p[6]], peri: [Math.atan2(p[2], p[1]), p[3]], lon: [p[9], p[10]], waves,
  };
}

/** Steps small enough to be linear over the whole time span. */
const probeSteps = (p, span) => p.map((value, k) => {
  if (k === 0) return value * 1e-6;
  const isRate = k === 3 || k === 6 || k === 10 || (k > 10 && (k - 11) % 3 === 1);
  return isRate ? 1e-6 / span : 1e-6;
});

function residuals(p, samples) {
  const orbit = unpack(p);
  return samples.flatMap(({ t, r }) => moonOffset(orbit, t).map((x, k) => (x - r[k]) / p[0]));
}

function solve(matrix, right) {
  const m = matrix.map((row, i) => [...row, right[i]]);
  const n = right.length;
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r;
    [m[c], m[pivot]] = [m[pivot], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c || m[c][c] === 0) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/** Levenberg-Marquardt least squares. */
function refine(start, samples) {
  const span = Math.max(...samples.map(s => Math.abs(s.t)));
  let p = start;
  let error = residuals(p, samples);
  let cost = dotAll(error, error);
  let damping = 1e-3;
  for (let round = 0; round < 60; round++) {
    const steps = probeSteps(p, span);
    const slopes = p.map((_, k) => {
      const nudged = [...p];
      nudged[k] += steps[k];
      const moved = residuals(nudged, samples);
      return moved.map((x, j) => (x - error[j]) / steps[k]);
    });
    const scale = slopes.map(s => Math.sqrt(dotAll(s, s)) || 1);
    const normal = slopes.map((a, i) => slopes.map((b, j) => dotAll(a, b) / (scale[i] * scale[j])));
    const right = slopes.map((s, i) => -dotAll(s, error) / scale[i]);
    let improved = false;
    for (let attempt = 0; attempt < 8 && !improved; attempt++) {
      const move = solve(normal.map((row, i) => row.map((x, j) => (i === j ? x * (1 + damping) : x))), right);
      const next = p.map((x, i) => x + move[i] / scale[i]);
      const nextError = residuals(next, samples);
      const nextCost = dotAll(nextError, nextError);
      if (nextCost < cost) {
        improved = cost - nextCost > cost * 1e-7;
        [p, error, cost] = [next, nextError, nextCost];
        damping /= 5;
        break;
      }
      damping *= 6;
    }
    if (!improved) break;
  }
  return p;
}

function dotAll(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

// ─── Fitting one moon ────────────────────────────────────────

function meanPole(samples) {
  const normal = unit(samples.map(({ r, v }) => unit(cross(r, v))).reduce((sum, n) => sum.map((x, k) => x + n[k]), [0, 0, 0]));
  return { pole: [Math.atan2(normal[1], normal[0]), Math.asin(normal[2])] };
}

/** A first guess from a few revolutions: the mean plane, size and period. */
function firstGuess(samples) {
  const { pole } = meanPole(samples);
  const normal = [Math.cos(pole[1]) * Math.cos(pole[0]), Math.cos(pole[1]) * Math.sin(pole[0]), Math.sin(pole[1])];
  const east = [normal[2] * Math.cos(pole[0]), normal[2] * Math.sin(pole[0]), -Math.cos(pole[1])];
  const ahead = cross(normal, east);
  const angles = samples.map(({ r }) => Math.atan2(dot(r, ahead), dot(r, east)));
  for (let k = 1; k < angles.length; k++) {
    while (angles[k] - angles[k - 1] > Math.PI) angles[k] -= 2 * Math.PI;
    while (angles[k] - angles[k - 1] < -Math.PI) angles[k] += 2 * Math.PI;
  }
  const last = samples.length - 1;
  const rate = (angles[last] - angles[0]) / (samples[last].t - samples[0].t);
  const a = samples.reduce((sum, { r }) => sum + Math.hypot(...r), 0) / samples.length;
  return { a, e: 0.002, i: 0.002, pole, node: [0, 0], peri: [0, 0], lon: [angles[0] - rate * samples[0].t, rate], waves: [] };
}

/** How far ahead of the model the moon is along its orbit, rad. */
function lead(orbit, { t, r }) {
  const model = moonOffset(orbit, t);
  const before = moonOffset(orbit, t - 0.001 / Math.abs(orbit.lon[1]));
  const forward = unit(model.map((x, k) => x - before[k]));
  return dot(r.map((x, k) => x - model[k]), forward) / orbit.a;
}

/** The strongest regular wobble left in the longitude. */
function strongestWave(orbit, samples) {
  const leads = samples.map(s => lead(orbit, s));
  const span = samples.at(-1).t - samples[0].t;
  let best = { power: 0 };
  // From one swing per two spans to one per 25 days, evenly in frequency
  const resolution = Math.PI / (2 * span);
  for (let rate = resolution; rate < (2 * Math.PI) / 25; rate += resolution) {
    let [s, c] = [0, 0];
    samples.forEach(({ t }, k) => { s += leads[k] * Math.sin(rate * t); c += leads[k] * Math.cos(rate * t); });
    const power = Math.hypot(s, c);
    if (power > best.power) best = { power, wave: [(2 * power) / samples.length, rate, Math.atan2(c, s)] };
  }
  return best.wave;
}

function errorsOf(orbit, samples) {
  const degrees = samples.map(({ t, r }) => {
    const model = moonOffset(orbit, t);
    return Math.hypot(...model.map((x, k) => x - r[k])) / Math.hypot(...r) * (180 / Math.PI);
  });
  return { worstDeg: Math.max(...degrees), rmsDeg: Math.sqrt(degrees.reduce((sum, d) => sum + d * d, 0) / degrees.length) };
}

/**
 * A flattened planet turns the plane of an orbit backwards about as fast as it
 * turns the ellipse forwards. The solver cannot find that turning by itself, so
 * start it off from there, with a few directions for the node; keep the best.
 */
function withTurningPlane(p, samples) {
  const orbit = unpack(p);
  const pole = meanPole(samples);
  const starts = [0, 1, 2, 3].map(quarter => pack({ ...orbit, ...pole, i: 0.01, node: [quarter * (Math.PI / 2), -orbit.peri[1]] }));
  const costOf = q => { const error = residuals(q, samples); return dotAll(error, error); };
  return [p, ...starts.map(start => refine(start, samples))].sort((a, b) => costOf(a) - costOf(b))[0];
}

async function fitMoon([id, body, planet]) {
  const center = `500@${planet}`;
  const now = dayOf('2015-01-01');
  const recentre = samples => samples.map(s => ({ ...s, t: s.t - now })); // rates and offsets stay independent
  const near = recentre(await vectors(body, center, now - 6, now + 6, 288));
  const year = recentre(await vectors(body, center, now - 700, now + 700, 1163));
  const all = recentre(await vectors(body, center, dayOf(FROM), dayOf(TO), 2999));

  // Widen the window step by step, so that the count of revolutions is never lost
  let p = refine(pack(firstGuess(near)), near);
  for (const reach of [20, 60, 200, 700]) p = refine(p, year.filter(s => Math.abs(s.t) <= reach));
  p = withTurningPlane(p, year);
  for (const reach of [2000, 6000, 12000, Infinity]) p = refine(p, all.filter(s => Math.abs(s.t) <= reach));
  let errors = errorsOf(unpack(p), all);
  while ((p.length - 11) / 3 < MAX_WAVES && errors.worstDeg > GOOD_ENOUGH_DEG) {
    const next = refine([...p, ...strongestWave(unpack(p), all)], all);
    const nextErrors = errorsOf(unpack(next), all);
    if (nextErrors.rmsDeg > errors.rmsDeg * 0.99) break; // nothing regular is left
    [p, errors] = [next, nextErrors];
  }

  const fitted = unpack(p);
  const atJ2000 = ([value, rate]) => [value - rate * now, rate];
  const orbit = {
    ...fitted, node: atJ2000(fitted.node), peri: atJ2000(fitted.peri), lon: atJ2000(fitted.lon),
    waves: fitted.waves.map(([amplitude, rate, phase]) => [amplitude, rate, phase - rate * now]),
  };
  console.log(`${id.padEnd(10)} period ${(2 * Math.PI / Math.abs(orbit.lon[1])).toFixed(5)} d, e ${orbit.e.toFixed(5)}, ${orbit.waves.length} waves, error ${errors.rmsDeg.toFixed(3)} deg rms, ${errors.worstDeg.toFixed(3)} worst`);
  return [id, { ...orbit, ...Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, Number(v.toFixed(3))])) }];
}

const only = process.argv.slice(2);
const orbits = {};
for (const moon of MOONS.filter(([id]) => only.length === 0 || only.includes(id))) {
  const [id, orbit] = await fitMoon(moon);
  orbits[id] = orbit;
}
if (only.length === 0) {
  mkdirSync(dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, JSON.stringify({ source: 'Fitted to JPL Horizons', from: FROM, to: TO, orbits }));
  console.log(`Wrote ${OUT_FILE}`);
}
