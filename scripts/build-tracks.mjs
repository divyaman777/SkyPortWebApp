#!/usr/bin/env node
/**
 * Records the real paths of spacecraft, comets and well-known asteroids from
 * JPL Horizons. Points are placed where the path bends, so that the curves
 * between them stay close to it: within 0.01° as seen from the Sun, and
 * within 0.4% of the distance to a planet that it passes.
 *
 * Close passes are stored relative to the planet, because the app's own planet
 * positions differ from JPL's by more than some of these passes were far.
 *
 * Output: public/data/solar/tracks.json, and past-tracks.json for missions that are over
 *   { source, generatedAt, tracks: { [id]: TrackSegment[] } }   see lib/track.mjs
 *
 * Usage: node scripts/build-tracks.mjs [id ...]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { hermite } from '../lib/track.mjs';
import { dayOf, vectors } from './solar/horizons.mjs';
import { TRACKED, TRACKED_PAST } from './solar/tracked-objects.mjs';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar');
const AU_KM = 149597870.7;
const FINE_STEPS_PER_DAY = 96;

/** Within this distance of a planet, a path is stored relative to it. */
const NEAR = {
  venus: { center: '500@299', reach: 0.012 * AU_KM }, earth: { center: '500@399', reach: 0.02 * AU_KM },
  mars: { center: '500@499', reach: 0.012 * AU_KM }, jupiter: { center: '500@599', reach: 0.12 * AU_KM },
  saturn: { center: '500@699', reach: 0.12 * AU_KM }, uranus: { center: '500@799', reach: 0.08 * AU_KM },
  neptune: { center: '500@899', reach: 0.08 * AU_KM }, pluto: { center: '500@999', reach: 0.03 * AU_KM },
};
const PASS_TOLERANCE = 0.004; // share of the distance to the planet
const CRUISE_TOLERANCE = 2e-4; // share of the distance to the Sun: 0.01°

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const toSegment = (center, points) => ({ center, t: points.map(p => p.t), r: points.flatMap(p => p.r), v: points.flatMap(p => p.v) });

/** Drops every point that the curve through its neighbours predicts well enough. */
function thin(points, toleranceAt) {
  const kept = [points[0]];
  let from = 0;
  while (from < points.length - 1) {
    let reach = 1;
    const fits = to => {
      const curve = toSegment('', [points[from], points[to]]);
      const stride = Math.max(1, Math.floor((to - from) / 24));
      for (let k = from + 1; k < to; k += stride) {
        if (distance(hermite(curve, 0, points[k].t), points[k].r) > toleranceAt(points[k])) return false;
      }
      return true;
    };
    while (from + reach * 2 < points.length && fits(from + reach * 2)) reach *= 2;
    let [good, bad] = [reach, Math.min(reach * 2, points.length - from)];
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (fits(from + middle)) good = middle;
      else bad = middle;
    }
    from += good;
    kept.push(points[from]);
  }
  return kept;
}

/** Stretches of time in which the path is close to `planet`. */
function passesOf(helio, planetPath, reach) {
  const passes = [];
  helio.forEach(({ t, r }, k) => {
    if (distance(r, planetPath[k].r) > reach) return;
    const last = passes.at(-1);
    if (last && t - last.to < 3) last.to = t;
    else passes.push({ from: t, to: t });
  });
  return passes;
}

const planetPaths = new Map();
async function planetPath(center, from, to, days) {
  const key = `${center} ${from} ${to}`;
  if (!planetPaths.has(key)) planetPaths.set(key, await vectors(center.slice(4), '500@10', from, to, days));
  return planetPaths.get(key);
}

const MOST_VECTORS = 60000; // per request

/** Laps around a planet, after arrival. */
async function orbitSegment(horizons, { planet, from, to }) {
  const [start, end] = [dayOf(from), dayOf(to)];
  const pieces = Math.ceil(((end - start) * FINE_STEPS_PER_DAY) / MOST_VECTORS);
  const points = [];
  for (let k = 0; k < pieces; k++) {
    const [a, b] = [start + ((end - start) * k) / pieces, start + ((end - start) * (k + 1)) / pieces];
    const piece = await vectors(horizons, NEAR[planet].center, a, b, Math.round((b - a) * FINE_STEPS_PER_DAY));
    points.push(...(k === 0 ? piece : piece.slice(1)));
  }
  return toSegment(planet, thin(points, ({ r }) => Math.hypot(...r) * PASS_TOLERANCE));
}

async function trackOf({ id, horizons, from, to, toleranceKm = 40000, passes = [], orbit, stepsPerDay = FINE_STEPS_PER_DAY }) {
  const [start, end] = [dayOf(from), dayOf(to)];
  const days = Math.round(end - start);
  const helio = await vectors(horizons, '500@10', start, end, days);

  const near = [];
  for (const planet of passes) {
    const { center, reach } = NEAR[planet];
    for (const pass of passesOf(helio, await planetPath(center, start, end, days), reach)) {
      const [a, b] = [Math.max(start, pass.from - 1), Math.min(end, pass.to + 1)];
      const points = await vectors(horizons, center, a, b, Math.min(MOST_VECTORS, Math.max(2, Math.round((b - a) * stepsPerDay))));
      near.push({ a, b, segment: toSegment(planet, thin(points, ({ r }) => Math.hypot(...r) * PASS_TOLERANCE)) });
    }
  }
  near.sort((x, y) => x.a - y.a);

  const segments = [];
  let cursor = start;
  const cruise = until => {
    const points = helio.filter(({ t }) => t >= cursor - 1 && t <= until + 1);
    if (points.length > 1) segments.push(toSegment('sun', thin(points, ({ r }) => Math.min(toleranceKm, Math.hypot(...r) * CRUISE_TOLERANCE))));
  };
  for (const { a, b, segment } of near) {
    if (a > cursor) cruise(a);
    segments.push(segment);
    cursor = b;
  }
  if (cursor < end) cruise(end);
  if (orbit) segments.push(await orbitSegment(horizons, orbit));
  // Passes first, so that they win where they overlap with the cruise
  segments.sort((x, y) => Number(x.center === 'sun') - Number(y.center === 'sun'));

  const count = segments.reduce((sum, { t }) => sum + t.length, 0);
  console.log(`${id.padEnd(20)} ${from} to ${to}: ${count} points, passes: ${near.map(({ segment, a }) => `${segment.center} ${new Date((a + 10957.5 + 1) * 86400000).toISOString().slice(0, 7)}`).join(', ') || 'none'}`);
  return segments;
}

/** Near planets, things move so fast that ten seconds matter. */
const rounded = ({ center, t, r, v }) => ({ center, t: t.map(x => Number(x.toFixed(center === 'sun' ? 4 : 6))), r: r.map(Math.round), v: v.map(x => Number(x.toFixed(5))) });

const only = process.argv.slice(2);

async function build(objects, fileName) {
  const chosen = objects.filter(({ id }) => only.length === 0 || only.includes(id));
  if (chosen.length === 0) return;
  const file = resolve(OUT_DIR, fileName);
  const tracks = only.length > 0 && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).tracks : {};
  for (const object of chosen) {
    try {
      tracks[object.id] = (await trackOf(object)).map(rounded);
    } catch (err) {
      console.error(`${object.id}: ${err.message}`);
      process.exitCode = 1;
    }
  }
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify({ source: 'JPL Horizons', generatedAt: new Date().toISOString(), tracks }));
  console.log(`Wrote ${file}`);
}

await build(TRACKED, 'tracks.json');
await build(TRACKED_PAST, 'past-tracks.json');
