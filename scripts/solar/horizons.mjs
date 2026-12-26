/**
 * State vectors from JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), the
 * ephemerides NASA navigates with. Axes: ecliptic and equinox of J2000.
 * Times: days since J2000.0 (JD 2451545.0) in TDB, which TT matches to 2 ms.
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
export const J2000_JD = 2451545;
const PAUSE_MS = 400; // JPL asks for one request at a time

/** Set HORIZONS_CACHE to a directory to keep replies while working on the scripts. */
const cacheDir = process.env.HORIZONS_CACHE;

export const dayOf = isoDate => Date.parse(isoDate) / 86400000 + 2440587.5 - J2000_JD;

async function request(params) {
  const query = new URLSearchParams({ format: 'text', ...params }).toString();
  const cached = cacheDir && join(cacheDir, `${createHash('sha1').update(query).digest('hex')}.txt`);
  if (cached && existsSync(cached)) return readFileSync(cached, 'utf8');

  await new Promise(resolve => setTimeout(resolve, PAUSE_MS));
  const res = await fetch(`${API}?${query}`);
  const text = await res.text();
  if (!res.ok || !text.includes('$$SOE')) {
    throw new Error(`Horizons gave no ephemeris for ${params.COMMAND} (${res.status}): ${text.slice(-400)}`);
  }
  if (cached) {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, text);
  }
  return text;
}

/**
 * @param {string} body    Horizons id, e.g. "602" (Enceladus) or "-31" (Voyager 1)
 * @param {string} center  e.g. "500@699" (Saturn) or "500@10" (the Sun)
 * @param {number} from    days since J2000
 * @param {number} to
 * @param {number} steps   equal steps between them
 * @returns {Promise<{t: number, r: number[], v: number[]}[]>} km and km/s
 */
export async function vectors(body, center, from, to, steps) {
  const text = await request({
    COMMAND: `'${body}'`, CENTER: `'${center}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS',
    START_TIME: `'JD${(from + J2000_JD).toFixed(6)}'`, STOP_TIME: `'JD${(to + J2000_JD).toFixed(6)}'`, STEP_SIZE: `'${steps}'`,
    REF_PLANE: 'ECLIPTIC', REF_SYSTEM: 'ICRF', OUT_UNITS: "'KM-S'", VEC_TABLE: "'2'", CSV_FORMAT: 'YES',
  });
  return text.split('$$SOE')[1].split('$$EOE')[0].trim().split('\n').map(line => {
    const cells = line.split(',').map(cell => cell.trim());
    const [x, y, z, vx, vy, vz] = cells.slice(2, 8).map(Number);
    return { t: Number(cells[0]) - J2000_JD, r: [x, y, z], v: [vx, vy, vz] };
  });
}
