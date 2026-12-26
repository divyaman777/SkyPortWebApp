#!/usr/bin/env node
/**
 * Records the orbits of spacecraft around the Moon and the planets, from JPL
 * Horizons, for as long as JPL's own prediction goes, at most until TO.
 *
 * Output: public/data/solar/orbiters.json
 *   { source, made, orbiters: { [id]: OrbiterPath } }
 *   made: when all of them were last recorded; not changed by recording only some.
 *   errorKm: 95 out of 100 positions between the records are closer than this.
 *
 * Usage: node scripts/build-orbiters.mjs [id ...]
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { ORBITERS } from './solar/orbiters.mjs';
import { orbitOf } from './solar/record-orbit.mjs';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar', 'orbiters.json');
const TO = '2028-06-01';

const only = process.argv.slice(2);
const { made, orbiters } = only.length > 0 && existsSync(OUT_FILE)
  ? JSON.parse(readFileSync(OUT_FILE, 'utf8'))
  : { made: new Date().toISOString().slice(0, 10), orbiters: {} };
for (const orbiter of ORBITERS) {
  if (only.length > 0 && !only.includes(orbiter.id)) continue;
  const { path, error } = await orbitOf(orbiter, orbiter.to ?? TO);
  orbiters[orbiter.id] = path;
  console.log(`${orbiter.id.padEnd(16)} ${path.at.length} records, 95% within ${error.typical.toFixed(0)} km, worst ${error.worst.toFixed(0)} km, at ${error.radius.toFixed(0)} km from the centre`);
}
writeFileSync(OUT_FILE, `${JSON.stringify({ source: 'JPL Horizons', made, orbiters })}\n`);
