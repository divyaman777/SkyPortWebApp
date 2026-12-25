#!/usr/bin/env node
/**
 * Fetch Artemis II (Orion) real trajectory from JPL Horizons.
 *
 * Stored as real kilometres in the equatorial J2000 frame, so the app can draw
 * it at either scale (lib/space-scale.ts) next to the Moon and satellites.
 *
 * Horizons starts ~3.4 h after liftoff. The missing hours are reconstructed:
 * the first real state is integrated backwards to its perigee, and the ascent
 * and parking orbit before that are an approximate arc from the launch pad.
 * Those points carry `est: 1`.
 *
 * Usage: node scripts/fetch-artemis-trajectory.mjs
 * Output: public/artemis-live-trajectory.json
 */

import { writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HORIZONS_URL = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const ORION_CMD = '-1024'; // Artemis II / Orion MPCV (Integrity)
const MOON_CMD = '301';    // Earth's Moon
const MISSION_START_MS = Date.UTC(2026, 3, 1, 22, 35, 12); // Apr 1, 2026 22:35:12 UTC (actual launch)

// Horizons ephemeris coverage for -1024 (post-mission reconstruction):
// 2026-Apr-02 01:58 TDB through 2026-Apr-10 23:51 TDB — the first ~3.4 h
// (launch + LEO checkout) are not in Horizons, so we prepend a synthetic
// launch point at KSC's actual ECI position at liftoff.
const START_TIME = '2026-04-02 02:00';
const STOP_TIME = '2026-04-10 23:51';
const STEP_SIZE = '10 min';

// KSC LC-39B geodetic position
const KSC_LAT_DEG = 28.6272;
const KSC_LON_DEG = -80.6208;

/** Greenwich Mean Sidereal Time (radians) — standard IAU 1982-ish approximation */
function gmstRad(dateMs) {
  const jd = dateMs / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  let gmstDeg =
    280.46061837 +
    360.98564736629 * (jd - 2451545.0) +
    0.000387933 * T * T -
    (T * T * T) / 38710000.0;
  gmstDeg = ((gmstDeg % 360) + 360) % 360;
  return (gmstDeg * Math.PI) / 180;
}

const EARTH_R_KM = 6371;
const MOON_R_KM = 1737.4;
const MU_EARTH = 398600.4418; // km³/s²
const PARKING_ORBIT_KM = 185; // altitude; the estimated perigee must not dip below

const length = v => Math.hypot(v[0], v[1], v[2]);
const scale = (v, k) => v.map(c => c * k);
const add = (a, b) => a.map((c, i) => c + b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const raiseToOrbit = r => scale(r, Math.max(1, (EARTH_R_KM + PARKING_ORBIT_KM) / length(r)));
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function parseVectors(raw) {
  const soe = raw.indexOf('$$SOE');
  const eoe = raw.indexOf('$$EOE');
  if (soe < 0 || eoe < 0) {
    console.error('No $$SOE/$$EOE markers found in Horizons response');
    console.error('Response excerpt:', raw.slice(0, 500));
    return [];
  }

  const block = raw.slice(soe + 5, eoe).trim();
  const results = [];

  for (const line of block.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    const cols = t.split(',').map(s => s.trim());
    if (cols.length < 8) continue;

    const jd = parseFloat(cols[0]);
    const x  = parseFloat(cols[2]);
    const y  = parseFloat(cols[3]);
    const z  = parseFloat(cols[4]);
    const vx = parseFloat(cols[5]);
    const vy = parseFloat(cols[6]);
    const vz = parseFloat(cols[7]);

    if (!isNaN(jd) && !isNaN(x) && !isNaN(vx)) {
      results.push({ jd, x, y, z, vx, vy, vz });
    }
  }
  return results;
}

async function queryHorizons(command, label, start = START_TIME, stop = STOP_TIME, step = STEP_SIZE) {
  console.log(`  Fetching ${label} (COMMAND='${command}', ${step} steps)...`);
  const params = [
    `format=text`,
    `COMMAND='${command}'`,
    `CENTER='500@399'`,
    `MAKE_EPHEM='YES'`,
    `TABLE_TYPE='VECTORS'`,
    `START_TIME='${start}'`,
    `STOP_TIME='${stop}'`,
    `STEP_SIZE='${step}'`,
    `OUT_UNITS='KM-S'`,
    `REF_SYSTEM='J2000'`,
    `REF_PLANE='FRAME'`, // Earth mean equator (equatorial J2000) — Horizons defaults to ECLIPTIC, which would twist the whole trajectory ~23.4° out of the scene's ECI frame
    `CSV_FORMAT='YES'`,
  ].join('&');

  let res = await fetch(`${HORIZONS_URL}?${encodeURI(params)}`);
  if (res.status === 503) {
    // Horizons rate-limits bursts — back off once and retry
    await new Promise(r => setTimeout(r, 5000));
    res = await fetch(`${HORIZONS_URL}?${encodeURI(params)}`);
  }
  if (!res.ok) throw new Error(`Horizons returned ${res.status} for ${label}`);

  const text = await res.text();
  const vectors = parseVectors(text);
  console.log(`  Got ${vectors.length} state vectors for ${label}`);
  return vectors;
}

/** Replace coarse points inside the dense window with the dense samples */
function mergeDense(coarse, dense) {
  if (!dense.length) return coarse;
  const lo = dense[0].jd, hi = dense[dense.length - 1].jd;
  return coarse
    .filter(p => p.jd < lo || p.jd > hi)
    .concat(dense)
    .sort((a, b) => a.jd - b.jd);
}

/** One RK4 step of two-body motion; a negative dt runs time backwards. */
function stepTwoBody(r, v, dt) {
  const accel = p => scale(p, -MU_EARTH / length(p) ** 3);
  const k1v = accel(r), k1r = v;
  const k2v = accel(add(r, scale(k1r, dt / 2))), k2r = add(v, scale(k1v, dt / 2));
  const k3v = accel(add(r, scale(k2r, dt / 2))), k3r = add(v, scale(k2v, dt / 2));
  const k4v = accel(add(r, scale(k3r, dt))), k4r = add(v, scale(k3v, dt));
  const blend = (a, b, c, d) => a.map((_, i) => (a[i] + 2 * b[i] + 2 * c[i] + d[i]) / 6);
  return {
    r: add(r, scale(blend(k1r, k2r, k3r, k4r), dt)),
    v: add(v, scale(blend(k1v, k2v, k3v, k4v), dt)),
  };
}

function toPoint(hour, r, v, estimated) {
  const point = {
    hour: +hour.toFixed(4),
    p: r.map(c => +c.toFixed(1)),
    v: v.map(c => +c.toFixed(4)),
  };
  if (estimated) point.est = 1;
  return point;
}

/** Launch pad to the first Horizons state (see the file header). */
function reconstructAscent(first) {
  const STEP_S = 20;
  const points = [];
  let { hour, r, v } = first;

  // Backwards along the real high Earth orbit until perigee
  while (hour > 0.2) {
    const previous = stepTwoBody(r, v, -STEP_S);
    if (length(previous.r) > length(r) && length(r) < EARTH_R_KM + 3000) break;
    ({ r, v } = previous);
    hour -= STEP_S / 3600;
    points.push(toPoint(hour, raiseToOrbit(r), v, true));
  }

  r = raiseToOrbit(r);

  // Parking orbit: sweep from the pad's direction to perigee in the same plane
  const normal = scale(cross(r, v), 1 / length(cross(r, v)));
  const lat = (KSC_LAT_DEG * Math.PI) / 180;
  const lon = gmstRad(MISSION_START_MS) + (KSC_LON_DEG * Math.PI) / 180;
  const pad = scale([Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], EARTH_R_KM);
  const angleBetween = (a, b) => {
    const angle = Math.atan2(dot(cross(a, b), normal), dot(a, b));
    return (angle + 2 * Math.PI) % (2 * Math.PI);
  };
  const LEO_RATE = (2 * Math.PI) / 1.5; // rad/h, a ~90 min parking orbit
  let sweep = angleBetween(pad, r);
  sweep += 2 * Math.PI * Math.max(0, Math.round((hour * LEO_RATE - sweep) / (2 * Math.PI)));

  const xAxis = scale(r, 1 / length(r));
  const yAxis = cross(normal, xAxis);
  const padHeight = dot(pad, normal); // the pad is slightly out of the plane
  const steps = Math.max(12, Math.ceil(sweep / 0.05));
  const ascent = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = -sweep * (1 - t);
    const climb = Math.min(1, t * 8);
    const radius = EARTH_R_KM + (length(r) - EARTH_R_KM) * climb * (2 - climb);
    const inPlane = add(scale(xAxis, Math.cos(angle)), scale(yAxis, Math.sin(angle)));
    const direction = add(inPlane, scale(normal, (padHeight / EARTH_R_KM) * (1 - climb)));
    const speed = 0.4 + (length(v) - 0.4) * climb;
    const forward = add(scale(xAxis, -Math.sin(angle)), scale(yAxis, Math.cos(angle)));
    ascent.push(toPoint(hour * t, scale(direction, radius / length(direction)), scale(forward, speed), true));
  }
  ascent.pop(); // perigee itself is already the last back-propagated point

  return [...ascent, ...points.reverse()];
}

function buildTrajectory(orion, moon) {
  let perilune = Infinity;
  const real = [];
  orion.forEach((o, i) => {
    const hour = ((o.jd - 2440587.5) * 86400000 - MISSION_START_MS) / 3600000;
    if (hour < 0) return;
    real.push({ hour, r: [o.x, o.y, o.z], v: [o.vx, o.vy, o.vz] });
    const m = moon[i]; // Orion and Moon queries share times, so indices line up
    if (m) perilune = Math.min(perilune, Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z));
  });
  return {
    points: [...reconstructAscent(real[0]), ...real.map(s => toPoint(s.hour, s.r, s.v))],
    periluneAltKm: Math.round(perilune - MOON_R_KM),
  };
}

async function main() {
  console.log('[ARTEMIS] Fetching real trajectory from JPL Horizons...');
  console.log(`  Orion ID: ${ORION_CMD} | Moon ID: ${MOON_CMD}`);
  console.log(`  Mission start: ${new Date(MISSION_START_MS).toISOString()}`);
  console.log('');

  // Coarse 10-min sweep of the whole mission, plus a dense 1-min window
  // around the perigee pass / TLI burn (hour ~24-27) where Orion moves at
  // ~10 km/s and 10-min sampling leaves visible corners in the path.
  const DENSE_START = '2026-04-02 21:30';
  const DENSE_STOP = '2026-04-03 03:00';
  // Sequential — Horizons rate-limits parallel bursts
  const orionCoarse = await queryHorizons(ORION_CMD, 'Orion MPCV');
  const moonCoarse = await queryHorizons(MOON_CMD, 'Moon');
  const orionDense = await queryHorizons(ORION_CMD, 'Orion MPCV (perigee/TLI dense)', DENSE_START, DENSE_STOP, '1 min');
  const moonDense = await queryHorizons(MOON_CMD, 'Moon (perigee/TLI dense)', DENSE_START, DENSE_STOP, '1 min');
  const orion = mergeDense(orionCoarse, orionDense);
  const moon = mergeDense(moonCoarse, moonDense);

  if (!orion.length) {
    console.error('[ARTEMIS] ERROR: No Orion data returned from Horizons.');
    console.error('  The app will use the parametric fallback trajectory.');
    process.exit(1);
  }

  const { points, periluneAltKm } = buildTrajectory(orion, moon);
  const output = {
    trajectory: points,
    source: 'JPL Horizons',
    frame: 'j2000-km', // checked at load time
    orionId: ORION_CMD,
    noradId: 68538,
    cospar: '2026-069A',
    missionStart: new Date(MISSION_START_MS).toISOString(),
    periluneAltKm,
    fetchedAt: new Date().toISOString(),
  };

  const json = JSON.stringify(output);
  writeFileSync(resolve(__dirname, '..', 'public', 'artemis-live-trajectory.json'), json);

  const farthest = points.reduce((a, b) => (length(b.p) > length(a.p) ? b : a));
  const estimated = points.filter(p => p.est);
  console.log(`\n[ARTEMIS] Wrote ${points.length} points (${(json.length / 1024).toFixed(0)} KB)`);
  console.log(`  Reconstructed: T+0 to T+${estimated.at(-1).hour.toFixed(2)}h (${estimated.length} points)`);
  console.log(`  Farthest: ${length(farthest.p).toFixed(0)} km at T+${farthest.hour.toFixed(1)}h`);
  console.log(`  Perilune: ${periluneAltKm} km above the lunar surface`);
}

main().catch(err => {
  console.error('[ARTEMIS] Fatal error:', err.message);
  process.exit(1);
});
