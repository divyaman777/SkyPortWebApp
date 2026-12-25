#!/usr/bin/env node
/**
 * Fetches JWST's real path around the Sun-Earth L2 point from JPL Horizons.
 * Output: public/data/jwst-ephemeris.json, geocentric J2000 states every 2 days:
 *   { startMs, stepMs, states: [[x, y, z, vx, vy, vz], ...] }  km, km/s
 *
 * Re-run about once a year: Horizons refines its predictions after each
 * station-keeping burn, and the file only covers YEARS_AHEAD.
 *
 * Usage: node scripts/fetch-jwst-ephemeris.mjs
 */

import { mkdirSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'jwst-ephemeris.json');
const YEARS_AHEAD = 3;
const STEP_DAYS = 2;
const DAY_MS = 86400000;
const UNIX_EPOCH_JD = 2440587.5;

async function main() {
  const year = new Date().getUTCFullYear();
  const params = new URLSearchParams({
    format: 'text',
    COMMAND: "'-170'",
    CENTER: "'500@399'",
    MAKE_EPHEM: "'YES'",
    TABLE_TYPE: "'VECTORS'",
    START_TIME: `'${year}-01-01'`,
    STOP_TIME: `'${year + YEARS_AHEAD}-01-01'`,
    STEP_SIZE: `'${STEP_DAYS}d'`,
    OUT_UNITS: "'KM-S'",
    REF_SYSTEM: "'J2000'",
    REF_PLANE: "'FRAME'",
    CSV_FORMAT: "'YES'",
  });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`);
  const text = await res.text();
  const start = text.indexOf('$$SOE');
  const end = text.indexOf('$$EOE');
  if (!res.ok || start < 0 || end < 0) {
    throw new Error(`Horizons returned ${res.status}: ${text.slice(0, 400)}`);
  }

  const rows = text.slice(start + 5, end).trim().split('\n').map(line => line.split(','));
  const states = rows.map(cols => [
    ...cols.slice(2, 5).map(c => Math.round(parseFloat(c))),
    ...cols.slice(5, 8).map(c => +parseFloat(c).toFixed(6)),
  ]);
  const startMs = Math.round((parseFloat(rows[0][0]) - UNIX_EPOCH_JD) * DAY_MS);

  mkdirSync(dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, JSON.stringify({ source: 'JPL Horizons', startMs, stepMs: STEP_DAYS * DAY_MS, states }));
  console.log(`[JWST] ${states.length} states from ${new Date(startMs).toISOString().slice(0, 10)}`);
}

main().catch(err => {
  console.error('[JWST] Fatal error:', err.message);
  process.exit(1);
});
