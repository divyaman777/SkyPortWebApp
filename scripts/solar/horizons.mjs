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
/** Waits before trying again, while the server is busy or unreachable. */
const RETRY_AFTER_MS = [5_000, 30_000];
const TIMEOUT_MS = 120_000;

/** Set HORIZONS_CACHE to a directory to keep replies while working on the scripts. */
const cacheDir = process.env.HORIZONS_CACHE;

export const dayOf = isoDate => Date.parse(isoDate) / 86400000 + 2440587.5 - J2000_JD;
/** The date (YYYY-MM-DD) of a day since J2000. */
export const isoDayOf = days => new Date((days + J2000_JD - 2440587.5) * 86400000).toISOString().slice(0, 10);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** @returns {Promise<{ ok: boolean, status: number, text: string }>} */
async function ask(query) {
  for (let attempt = 0; ; attempt++) {
    await wait(PAUSE_MS);
    try {
      const res = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const text = await res.text();
      if (res.status < 500 || attempt === RETRY_AFTER_MS.length) return { ok: res.ok, status: res.status, text };
    } catch (err) {
      if (attempt === RETRY_AFTER_MS.length) throw new Error(`Horizons cannot be reached: ${err.message}`, { cause: err });
    }
    await wait(RETRY_AFTER_MS[attempt]);
  }
}

async function request(params) {
  const query = new URLSearchParams({ format: 'text', ...params }).toString();
  const cached = cacheDir && join(cacheDir, `${createHash('sha1').update(query).digest('hex')}.txt`);
  if (cached && existsSync(cached)) return readFileSync(cached, 'utf8');

  const { ok, status, text } = await ask(query);
  if (!ok || !text.includes('$$SOE')) {
    throw new Error(`Horizons gave no ephemeris for ${params.COMMAND} (${status}): ${text.slice(-400)}`);
  }
  if (cached) {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, text);
  }
  return text;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The day on which a path ends, from the message that Horizons gives when asked for more; null if there is none. */
export function endInMessage(text) {
  const match = text.match(/No ephemeris for target .* after A\.D\. (\d{4})-([A-Z]{3})-(\d\d)/);
  return match && `${match[1]}-${String(MONTHS.indexOf(match[2]) + 1).padStart(2, '0')}-${match[3]}`;
}

/** @returns {Promise<string>} the last day (YYYY-MM-DD) for which Horizons knows or predicts where a spacecraft is */
export async function lastDayOf(body) {
  const { status, text } = await ask(new URLSearchParams({
    format: 'text', COMMAND: `'${body}'`, CENTER: "'500@10'", OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS',
    START_TIME: `'${new Date().toISOString().slice(0, 10)}'`, STOP_TIME: "'2199-01-01'", STEP_SIZE: "'1'",
  }));
  const end = endInMessage(text);
  if (!end) throw new Error(`Horizons does not say how far it knows ${body} (${status}): ${text.slice(-400)}`);
  return end;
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
