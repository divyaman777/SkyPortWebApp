#!/usr/bin/env node
/**
 * The real asteroid belt: orbits of the largest known objects in each region,
 * from JPL's Small-Body Database (https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html).
 *
 * Output in public/data/solar/:
 *   asteroids.bin   little-endian, count (u32) then one array after another:
 *                     a (f32, au), M0 per object (f32, rad, at J2000), e (u16 / 65535),
 *                     i, node, peri (u16, 65536 = a full turn), H (u8, 0.1 mag from -2), group (u8)
 *   asteroids.json  { generatedAt, source, groups, counts, names: [...] }
 *
 * Usage: node scripts/build-asteroids.mjs
 */

import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { TRACKED } from './solar/tracked-objects.mjs';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar');
const API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api';
const GAUSS = 0.01720209895; // mean motion of an orbit of 1 au, rad/day
const J2000_JD = 2451545;
const TURN = 2 * Math.PI;

/** Brighter than `h`, so roughly complete down to the size in the comment. */
const GROUPS = [
  { id: 'near-earth', classes: ['AMO', 'APO', 'ATE', 'IEO'], h: 18 }, // ~0.9 km
  { id: 'main-belt', classes: ['IMB', 'MBA', 'OMB', 'MCA', 'HYA'], h: 13.3 }, // ~9 km
  { id: 'trojan', classes: ['TJN'], h: 13.3 }, // ~14 km
  { id: 'centaur', classes: ['CEN'], h: 12 },
  { id: 'beyond-neptune', classes: ['TNO'], h: 7.8 }, // ~120 km
];
/** Shown with paths of their own (scripts/solar/tracked-objects.mjs). */
const TRACKED_NUMBERS = new Set(TRACKED.map(({ horizons }) => horizons.match(/^(\d+);$/)?.[1]).filter(Boolean));
const MAX_UNCERTAINTY = 6; // JPL's 0 (excellent) to 9: beyond this the position is a guess

async function fetchGroup({ id, classes, h }) {
  const query = new URLSearchParams({
    fields: 'full_name,epoch,a,e,i,om,w,ma,H',
    'sb-kind': 'a', 'sb-class': classes.join(','),
    'sb-cdata': JSON.stringify({ AND: [`H|LT|${h}`, `condition_code|LE|${MAX_UNCERTAINTY}`] }),
    'full-prec': 'true',
  });
  const res = await fetch(`${API}?${query}`);
  if (!res.ok) throw new Error(`SBDB returned ${res.status} for ${id}: ${(await res.text()).slice(0, 200)}`);
  const { data, count } = await res.json();
  console.log(`${id}: ${count}`);
  return data.map(([name, epoch, a, e, i, node, peri, ma, magnitude]) => ({
    group: id, name: tidyName(name), epoch: Number(epoch), a: Number(a), e: Number(e),
    i: Number(i), node: Number(node), peri: Number(peri), ma: Number(ma), h: Number(magnitude),
  })).filter(({ name, a, e }) => a > 0 && e < 0.99 && !TRACKED_NUMBERS.has(name.split(' ')[0]));
}

/** "     4 Vesta (A807 FA)" → "4 Vesta"; unnamed ones keep their designation. */
function tidyName(fullName) {
  const name = fullName.trim();
  const named = name.match(/^(\d+ \D[^(]*)\(/);
  return (named ? named[1] : name.replace(/^\((.*)\)$/, '$1')).trim();
}

const wrap = angle => ((angle % TURN) + TURN) % TURN;
const asTurn = degrees => Math.round((wrap(degrees * (Math.PI / 180)) / TURN) * 65536) % 65536;

const objects = (await Promise.all(GROUPS.map(fetchGroup))).flat();
const count = objects.length;
const floats = pick => Buffer.from(Float32Array.from(objects, pick).buffer);
const shorts = pick => Buffer.from(Uint16Array.from(objects, pick).buffer);
const bytes = pick => Buffer.from(Uint8Array.from(objects, pick).buffer);

const binary = Buffer.concat([
  Buffer.from(Uint32Array.of(count).buffer),
  floats(o => o.a),
  floats(o => wrap(o.ma * (Math.PI / 180) - (GAUSS / o.a ** 1.5) * (o.epoch - J2000_JD))),
  shorts(o => Math.round(o.e * 65535)), shorts(o => asTurn(o.i)), shorts(o => asTurn(o.node)), shorts(o => asTurn(o.peri)),
  bytes(o => Math.min(255, Math.max(0, Math.round((o.h + 2) * 10)))),
  bytes(o => GROUPS.findIndex(({ id }) => id === o.group)),
]);

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(resolve(OUT_DIR, 'asteroids.bin'), binary);
writeFileSync(resolve(OUT_DIR, 'asteroids.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: 'JPL Small-Body Database',
  groups: GROUPS.map(({ id }) => id),
  names: objects.map(({ name }) => name),
}));
console.log(`${count} objects, ${(binary.length / 1024).toFixed(0)} KB`);
