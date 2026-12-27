/**
 * satellite-engine.ts
 *
 * Fetches real TLE data from Celestrak and computes positions, orbits and
 * passes with satellite.js (SGP4). JWST comes from a JPL ephemeris and the
 * Moon and Sun from astronomy-engine. Everything is in the inertial frame
 * described in frames.ts.
 */

import * as satellite from 'satellite.js';
import * as Astronomy from 'astronomy-engine';
import { SATELLITE_REGISTRY, REGISTRY_BY_NORAD } from './satellite-registry';
import { dot, length, moonPosition, sunPosition, sunlitFraction, type StateVector, type Vec3 } from './frames';
import { getJwstState, loadJwstEphemeris } from './jwst';

// ─── Types ───────────────────────────────────────────────────

export interface SatellitePosition {
  id: string;
  noradId: number;
  latitude: number;   // degrees
  longitude: number;  // degrees
  altitude: number;   // km
  velocity: number;   // km/s
  inclination: number; // degrees (from TLE)
  period: number;     // minutes (from TLE)
}

export interface MoonPosition {
  latitude: number;
  longitude: number;
  distance: number; // km from Earth center
  phase: string;
  illumination: number; // 0-100%
  /** Ahead of the Sun, degrees: 0 = new, 90 = first quarter, 180 = full. */
  phaseAngle: number;
}

interface TLEData {
  noradId: number;
  line1: string;
  line2: string;
  satrec: satellite.SatRec;
  fetchedAt: number;
}

// ─── Cache ───────────────────────────────────────────────────

const TLE_CACHE_KEY = 'skyport_tle_cache';
const TLE_CACHE_DURATION = 3600000; // 1 hour
const FETCH_TIMEOUT_MS = 10000;

interface TLECacheEntry {
  noradId: number;
  line1: string;
  line2: string;
  fetchedAt: number;
}

function loadTLECache(): Map<number, TLECacheEntry> {
  try {
    const raw = localStorage.getItem(TLE_CACHE_KEY);
    if (!raw) return new Map();
    const entries: TLECacheEntry[] = JSON.parse(raw);
    const now = Date.now();
    const map = new Map<number, TLECacheEntry>();
    for (const entry of entries) {
      if (now - entry.fetchedAt < TLE_CACHE_DURATION) {
        map.set(entry.noradId, entry);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

function saveTLECache(cache: Map<number, TLECacheEntry>) {
  try {
    localStorage.setItem(TLE_CACHE_KEY, JSON.stringify(Array.from(cache.values())));
  } catch {
    // localStorage full or unavailable
  }
}

// ─── TLE Store ───────────────────────────────────────────────

const tleStore = new Map<number, TLEData>();
let tleInitialized = false;
let tleInitPromise: Promise<void> | null = null;

// ─── TLE Fetching ────────────────────────────────────────────

async function fetchTLEForNorad(noradId: number): Promise<{ line1: string; line2: string } | null> {
  // Try Celestrak GP endpoint (JSON format, CORS-friendly)
  const url = `https://celestrak.org/NORAD/elements/gp.php?CATNR=${noradId}&FORMAT=TLE`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    const lines = text.trim().split('\n').map(l => l.trim()).filter(l => l.length > 0);

    if (lines.length >= 3) {
      // Format: name \n line1 \n line2
      return { line1: lines[1], line2: lines[2] };
    } else if (lines.length === 2) {
      return { line1: lines[0], line2: lines[1] };
    }
    console.warn(`[SKYPORT] TLE format unexpected for NORAD ${noradId}:`, text.substring(0, 200));
    return null;
  } catch (err) {
    console.warn(`[SKYPORT] TLE fetch failed for NORAD ${noradId}:`, err);
    return null;
  }
}

export async function initializeTLEs(): Promise<void> {
  if (tleInitialized) return;
  if (tleInitPromise) return tleInitPromise;

  tleInitPromise = (async () => {
    console.log('[SKYPORT] Fetching TLE data for all satellites...');
    const jwstReady = loadJwstEphemeris();

    // Load cache first
    const cache = loadTLECache();

    // Get NORAD IDs that need TLE (skip Moon, noradId=0)
    const noradIds = SATELLITE_REGISTRY
      .filter(e => e.noradId > 0 && e.special !== 'L2_POINT')
      .map(e => e.noradId);

    // Check which need fetching vs cached
    const toFetch: number[] = [];
    for (const id of noradIds) {
      const cached = cache.get(id);
      if (cached) {
        try {
          const satrec = satellite.twoline2satrec(cached.line1, cached.line2);
          tleStore.set(id, { noradId: id, line1: cached.line1, line2: cached.line2, satrec, fetchedAt: cached.fetchedAt });
          console.log(`[SKYPORT] TLE loaded from cache for NORAD ${id}`);
        } catch {
          toFetch.push(id);
        }
      } else {
        toFetch.push(id);
      }
    }

    // Fetch remaining in parallel
    if (toFetch.length > 0) {
      console.log(`[SKYPORT] Fetching TLEs for ${toFetch.length} satellites...`);
      const results = await Promise.allSettled(
        toFetch.map(async (noradId) => {
          const tle = await fetchTLEForNorad(noradId);
          if (tle) {
            try {
              const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
              const entry: TLEData = { noradId, line1: tle.line1, line2: tle.line2, satrec, fetchedAt: Date.now() };
              tleStore.set(noradId, entry);
              cache.set(noradId, { noradId, line1: tle.line1, line2: tle.line2, fetchedAt: Date.now() });
              console.log(`[SKYPORT] TLE fetched for NORAD ${noradId} ✓`);
            } catch (err) {
              console.warn(`[SKYPORT] TLE parse failed for NORAD ${noradId}:`, err);
            }
          }
        })
      );

      saveTLECache(cache);

      const succeeded = results.filter(r => r.status === 'fulfilled').length;
      console.log(`[SKYPORT] TLE fetch complete: ${succeeded}/${toFetch.length} succeeded`);
    }

    await jwstReady;
    tleInitialized = true;
    console.log(`[SKYPORT] Satellite engine initialized with ${tleStore.size} TLEs`);
  })();

  return tleInitPromise;
}

/** Make a satellite from the full catalogue available to every function here. */
export function registerTLE(noradId: number, line1: string, line2: string): void {
  if (tleStore.has(noradId)) return;
  const satrec = satellite.twoline2satrec(line1, line2);
  tleStore.set(noradId, { noradId, line1, line2, satrec, fetchedAt: Date.now() });
}

export function getTLE(noradId: number): { line1: string; line2: string; epoch: Date } | null {
  const tle = tleStore.get(noradId);
  if (!tle) return null;
  const { epochyr, epochdays } = tle.satrec;
  const year = epochyr < 57 ? 2000 + epochyr : 1900 + epochyr;
  return {
    line1: tle.line1,
    line2: tle.line2,
    epoch: new Date(Date.UTC(year, 0, 1) + (epochdays - 1) * 86400000),
  };
}

// ─── State vectors (what the 3D scene draws) ─────────────────

export interface OrbitTarget {
  noradId: number;
  special?: 'GEOSTATIONARY' | 'L2_POINT' | 'MOON';
}

/** Position and velocity in km and km/s, or null if the orbit is unknown. */
export function getStateVector(target: OrbitTarget, date: Date): StateVector | null {
  if (target.special === 'L2_POINT') return getJwstState(date);
  if (target.special === 'MOON') return getMoonState(date);

  const tle = tleStore.get(target.noradId);
  if (!tle) return null;
  const { position, velocity } = satellite.propagate(tle.satrec, date);
  if (!position || typeof position === 'boolean' || !velocity || typeof velocity === 'boolean') return null;
  if (!Number.isFinite(position.x)) return null;
  return { r: [position.x, position.y, position.z], v: [velocity.x, velocity.y, velocity.z] };
}

const MOON_VELOCITY_STEP_MS = 60000;

function getMoonState(date: Date): StateVector {
  const r = moonPosition(date);
  const next = moonPosition(new Date(date.getTime() + MOON_VELOCITY_STEP_MS));
  const seconds = MOON_VELOCITY_STEP_MS / 1000;
  return { r, v: r.map((c, i) => (next[i] - c) / seconds) as Vec3 };
}

/**
 * One full revolution around `middle`, as inertial positions in km. Orbits
 * drift, so the ends do not quite meet; this keeps the gap on the far side.
 */
export function getOrbitPath(target: OrbitTarget, middle: Date, steps = 240): Vec3[] {
  const tle = tleStore.get(target.noradId);
  if (!tle) return [];
  const periodMs = ((2 * Math.PI) / tle.satrec.no) * 60000;
  const path: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const state = getStateVector(target, new Date(middle.getTime() + (i / steps - 0.5) * periodMs));
    if (state) path.push(state.r);
  }
  return path;
}

export interface EclipseForecast {
  /** Share of the Sun visible right now, 0..1. */
  sunlit: number;
  /** When the satellite next crosses into or out of shadow; null if it does not soon. */
  nextChange: Date | null;
}

const ECLIPSE_STEP_MS = 20000;
const ECLIPSE_LOOKAHEAD_MS = 3 * 3600000;

export function forecastEclipse(target: OrbitTarget, date: Date): EclipseForecast | null {
  const sun = sunPosition(date); // moves < 0.15 deg over the lookahead
  const litAt = (ms: number) => {
    const state = getStateVector(target, new Date(ms));
    return state ? sunlitFraction(state.r, sun) : null;
  };
  const start = date.getTime();
  const sunlit = litAt(start);
  if (sunlit === null) return null;

  const isLit = sunlit > 0.5;
  for (let t = ECLIPSE_STEP_MS; t <= ECLIPSE_LOOKAHEAD_MS; t += ECLIPSE_STEP_MS) {
    const later = litAt(start + t);
    if (later !== null && later > 0.5 !== isLit) return { sunlit, nextChange: new Date(start + t) };
  }
  return { sunlit, nextChange: null };
}

// ─── Position Computation (what the panels display) ──────────

export function computeSatellitePosition(noradId: number, date?: Date): SatellitePosition | null {
  const tle = tleStore.get(noradId);
  if (!tle) return null;

  const now = date || new Date();
  const posVel = satellite.propagate(tle.satrec, now);

  if (!posVel.position || typeof posVel.position === 'boolean') return null;

  const posEci = posVel.position as satellite.EciVec3<number>;
  const velEci = posVel.velocity as satellite.EciVec3<number>;

  // Convert ECI to geodetic
  const gmstVal = satellite.gstime(now);
  const geo = satellite.eciToGeodetic(posEci, gmstVal);

  const latitude = satellite.degreesLat(geo.latitude);
  const longitude = satellite.degreesLong(geo.longitude);
  const altitude = geo.height; // km

  // Compute velocity magnitude
  const velocity = Math.sqrt(velEci.x ** 2 + velEci.y ** 2 + velEci.z ** 2);

  // Extract orbital elements from satrec
  const inclination = tle.satrec.inclo * (180 / Math.PI); // radians to degrees
  // satrec.no is mean motion in rad/min, so period = 2π / no
  const periodMinutes = (2 * Math.PI) / tle.satrec.no;

  // Find registry entry
  const registry = REGISTRY_BY_NORAD.get(noradId);

  return {
    id: registry?.id || `sat-${noradId}`,
    noradId,
    latitude,
    longitude,
    altitude,
    velocity,
    inclination,
    period: periodMinutes,
  };
}

// ─── Moon Position ───────────────────────────────────────────

const PHASE_NAMES = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Third Quarter', 'Waning Crescent',
];

/** The Moon's sub-Earth point, centre-to-centre distance and phase. */
export function computeMoonPosition(date: Date): MoonPosition {
  const r = moonPosition(date);
  const geo = satellite.eciToGeodetic({ x: r[0], y: r[1], z: r[2] }, satellite.gstime(date));
  const phaseAngle = Astronomy.MoonPhase(date);
  return {
    latitude: satellite.degreesLat(geo.latitude),
    longitude: satellite.degreesLong(geo.longitude),
    distance: length(r),
    phase: PHASE_NAMES[Math.round(phaseAngle / 45) % 8],
    illumination: Astronomy.Illumination(Astronomy.Body.Moon, date).phase_fraction * 100,
    phaseAngle,
  };
}

// ─── JWST Position (L2 Point) ────────────────────────────────

/** JWST's sub-Earth point, distance and speed relative to Earth. */
export function getJWSTPosition(date: Date): SatellitePosition {
  const { r, v } = getJwstState(date);
  const geo = satellite.eciToGeodetic({ x: r[0], y: r[1], z: r[2] }, satellite.gstime(date));
  return {
    id: 'jwst',
    noradId: 50463,
    latitude: satellite.degreesLat(geo.latitude),
    longitude: satellite.degreesLong(geo.longitude),
    altitude: geo.height,
    velocity: length(v),
    inclination: 0,
    period: 0, // it circles the L2 point, not Earth
  };
}

// ─── Satellite Pass Prediction ───────────────────────────────

export interface LookAngles {
  azimuth: number; // degrees, clockwise from north
  elevation: number; // degrees above the horizon
}

export interface PassPrediction {
  start: Date;
  peak: Date;
  end: Date;
  maxElevation: number; // degrees
  startAzimuth: number; // degrees, clockwise from north
  endAzimuth: number;
  duration: number; // seconds
  /** When and where it first can be seen: sunlit, while the ground is dark. Null if it cannot. */
  firstSeen: ({ at: Date } & LookAngles) | null;
}

const PASS_STEP_MS = 30000;
const DARK_SKY_SUN_ELEVATION = -6; // end of civil twilight
const toDegrees = (rad: number) => rad * (180 / Math.PI);

const observerLocation = (lat: number, lon: number, altitudeM: number): satellite.GeodeticLocation => ({
  latitude: satellite.degreesToRadians(lat),
  longitude: satellite.degreesToRadians(lon),
  height: altitudeM / 1000,
});

function lookAngles(r: Vec3, observer: satellite.GeodeticLocation, date: Date): LookAngles {
  const ecf = satellite.eciToEcf({ x: r[0], y: r[1], z: r[2] }, satellite.gstime(date));
  const { azimuth, elevation } = satellite.ecfToLookAngles(observer, ecf);
  return { azimuth: toDegrees(azimuth), elevation: toDegrees(elevation) };
}

/** Where in an observer's sky an inertial position (km) is. */
export const lookAnglesFrom = (lat: number, lon: number, r: Vec3, date: Date): LookAngles =>
  lookAngles(r, observerLocation(lat, lon, 0), date);

/** An observer's inertial position (km) and straight up, on the real, flattened Earth. */
export function observerAxes(lat: number, lon: number, date: Date): { origin: Vec3; up: Vec3 } {
  const observer = observerLocation(lat, lon, 0);
  const gmst = satellite.gstime(date);
  const { x, y, z } = satellite.ecfToEci(satellite.geodeticToEcf(observer), gmst);
  const theta = observer.longitude + gmst;
  const flat = Math.cos(observer.latitude);
  return { origin: [x, y, z], up: [flat * Math.cos(theta), flat * Math.sin(theta), Math.sin(observer.latitude)] };
}

/** Dark enough on the ground for satellites to stand out? */
export const isSkyDark = (lat: number, lon: number, date: Date): boolean =>
  lookAnglesFrom(lat, lon, sunPosition(date), date).elevation < DARK_SKY_SUN_ELEVATION;

/** Lower than this it hides behind buildings and haze. */
export const MIN_VIEWING_ELEVATION = 10;

/** Bright satellites can be seen while they are sunlit and the ground is dark. */
export function isVisibleFrom(lat: number, lon: number, r: Vec3, date: Date): boolean {
  return lookAnglesFrom(lat, lon, r, date).elevation > MIN_VIEWING_ELEVATION &&
    sunlitFraction(r, sunPosition(date)) > 0.5 &&
    isSkyDark(lat, lon, date);
}

/** No satellite climbs faster than this while below the horizon, so a search can skip ahead. */
const MAX_CLIMB_PER_STEP = 3; // degrees

export interface PassSearch {
  from?: Date;
  hours?: number;
  minElevation?: number; // skip passes that peak below this
  visibleOnly?: boolean;
  limit?: number;
}

const PEAK_STEP_MS = 2000;

/** A high pass climbs by many degrees between two steps of the search, so its top is looked for more closely. */
function highestPoint(noradId: number, observer: satellite.GeodeticLocation, near: Date): Pick<PassPrediction, 'peak' | 'maxElevation'> {
  let best = { peak: near, maxElevation: -90 };
  for (let t = -PASS_STEP_MS; t <= PASS_STEP_MS; t += PEAK_STEP_MS) {
    const peak = new Date(near.getTime() + t);
    const state = getStateVector({ noradId }, peak);
    const maxElevation = state ? lookAngles(state.r, observer, peak).elevation : -90;
    if (maxElevation > best.maxElevation) best = { peak, maxElevation };
  }
  return best;
}

export function predictPasses(
  noradId: number,
  observerLat: number,
  observerLon: number,
  { from = new Date(), hours = 24, minElevation = 0, visibleOnly = false, limit = Infinity }: PassSearch = {},
): PassPrediction[] {
  const observer = observerLocation(observerLat, observerLon, 0);
  const passes: PassPrediction[] = [];
  let current: PassPrediction | null = null;

  let steps = 1;
  for (let t = 0; t < hours * 3600000 && passes.length < limit; t += steps * PASS_STEP_MS) {
    const date = new Date(from.getTime() + t);
    const state = getStateVector({ noradId }, date);
    if (!state) return passes;
    const { azimuth, elevation } = lookAngles(state.r, observer, date);
    steps = Math.max(1, Math.floor(-elevation / MAX_CLIMB_PER_STEP));

    if (elevation > 0) {
      current ??= {
        start: date, peak: date, end: date, maxElevation: 0,
        startAzimuth: azimuth, endAzimuth: azimuth, duration: 0, firstSeen: null,
      };
      if (elevation > current.maxElevation) {
        current.maxElevation = elevation;
        current.peak = date;
      }
      current.end = date;
      current.endAzimuth = azimuth;
      if (!current.firstSeen && isVisibleFrom(observerLat, observerLon, state.r, date)) {
        current.firstSeen = { at: date, azimuth, elevation };
      }
    } else if (current) {
      current.duration = (date.getTime() - current.start.getTime()) / 1000;
      Object.assign(current, highestPoint(noradId, observer, current.peak));
      if (current.maxElevation >= minElevation && (current.firstSeen || !visibleOnly)) passes.push(current);
      current = null;
    }
  }
  return passes;
}

export function predictNextPass(noradId: number, lat: number, lon: number, from: Date, hours = 24): PassPrediction | null {
  return predictPasses(noradId, lat, lon, { from, hours, limit: 1 })[0] ?? null;
}

/** An observer's position in the inertial frame, km (spherical Earth, as drawn). */
export function observerEci(lat: number, lon: number, date: Date, radiusKm: number): Vec3 {
  const phi = satellite.degreesToRadians(lat);
  const theta = satellite.degreesToRadians(lon) + satellite.gstime(date);
  return [
    radiusKm * Math.cos(phi) * Math.cos(theta),
    radiusKm * Math.cos(phi) * Math.sin(theta),
    radiusKm * Math.sin(phi),
  ];
}

/** Greenwich Mean Sidereal Time in radians: how far the Earth has turned. */
const TRACK_STEP_MS = 60000;
const TRACK_STEPS = 100; // a full low orbit
const PHOTO_SUN_ELEVATION = 25; // degrees: high enough for a clear photo

/** The latest point on the ground track in good daylight, or null if none. */
export function lastDaylitGroundPoint(noradId: number, date: Date): { lat: number; lon: number } | null {
  for (let step = 0; step <= TRACK_STEPS; step++) {
    const when = new Date(date.getTime() - step * TRACK_STEP_MS);
    const position = computeSatellitePosition(noradId, when);
    if (!position) return null;
    const { latitude: lat, longitude: lon } = position;
    const sun = sunPosition(when);
    const sinElevation = dot(observerEci(lat, lon, when, 1), sun) / length(sun);
    if (sinElevation > Math.sin((PHOTO_SUN_ELEVATION * Math.PI) / 180)) return { lat, lon };
  }
  return null;
}

export function getGMST(date: Date): number {
  return satellite.gstime(date);
}
