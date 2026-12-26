#!/usr/bin/env node
/**
 * Records the real paths of spacecraft, comets and well-known asteroids from
 * JPL Horizons, as described in solar/record-track.mjs.
 *
 * Output: public/data/solar/tracks.json, and past-tracks.json for missions that are over
 *   { source, generatedAt, tracks: { [id]: TrackSegment[] } }   see lib/track.mjs
 *   generatedAt: when all of them were last recorded; not changed by recording only some.
 *
 * Usage: node scripts/build-tracks.mjs [id ...]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { isoDayOf } from './solar/horizons.mjs';
import { trackOf } from './solar/record-track.mjs';
import { TRACKED, TRACKED_PAST } from './solar/tracked-objects.mjs';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar');
const only = process.argv.slice(2);

function describe({ id, from, to }, segments) {
  const count = segments.reduce((sum, { t }) => sum + t.length, 0);
  const passes = segments.filter(({ center }) => center !== 'sun').map(({ center, t }) => `${center} ${isoDayOf(t[0] + 1).slice(0, 7)}`);
  return `${id.padEnd(20)} ${from} to ${to}: ${count} points, passes: ${passes.join(', ') || 'none'}`;
}

async function build(objects, fileName) {
  const chosen = objects.filter(({ id }) => only.length === 0 || only.includes(id));
  if (chosen.length === 0) return;
  const file = resolve(OUT_DIR, fileName);
  const known = only.length > 0 && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { generatedAt: new Date().toISOString(), tracks: {} };
  for (const object of chosen) {
    try {
      known.tracks[object.id] = await trackOf(object);
      console.log(describe(object, known.tracks[object.id]));
    } catch (err) {
      console.error(`${object.id}: ${err.message}`);
      process.exitCode = 1;
    }
  }
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify({ source: 'JPL Horizons', generatedAt: known.generatedAt, tracks: known.tracks }));
  console.log(`Wrote ${file}`);
}

await build(TRACKED, 'tracks.json');
await build(TRACKED_PAST, 'past-tracks.json');
