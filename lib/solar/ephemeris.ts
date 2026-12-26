/**
 * ephemeris.ts
 *
 * Where everything is. Heliocentric positions in km, on axes fixed to the
 * ecliptic and equinox of J2000, in double precision.
 *
 *   planets, Pluto, our Moon   astronomy-engine (VSOP87 and others, ~1 arcminute)
 *   Jupiter's four big moons   astronomy-engine
 *   other moons                ellipses fitted to JPL Horizons (moons.json)
 *   spacecraft around worlds   ellipses recorded from JPL Horizons (orbiters.json)
 *   everything else            paths recorded from JPL Horizons (tracks.json)
 */

import * as Astronomy from 'astronomy-engine';
import { moonOffset, type MoonOrbit } from '@/lib/moon-orbit.mjs';
import { orbiterOffset, type OrbiterPath } from '@/lib/orbiter-path.mjs';
import { trackPosition, type TrackSegment } from '@/lib/track.mjs';
import type { Vec3 } from '@/lib/frames';
import { getBody, type SolarBody } from './bodies';

export const AU_KM = 149597870.7;
const OBLIQUITY = 23.4392911 * (Math.PI / 180);
const [COS_OBLIQUITY, SIN_OBLIQUITY] = [Math.cos(OBLIQUITY), Math.sin(OBLIQUITY)];

/** J2000 equator axes → J2000 ecliptic axes. */
export const equatorToEcliptic = ([x, y, z]: Vec3): Vec3 =>
  [x, y * COS_OBLIQUITY + z * SIN_OBLIQUITY, z * COS_OBLIQUITY - y * SIN_OBLIQUITY];

const toKm = ({ x, y, z }: { x: number; y: number; z: number }): Vec3 => equatorToEcliptic([x * AU_KM, y * AU_KM, z * AU_KM]);

const PLANETS: Record<string, Astronomy.Body> = {
  mercury: Astronomy.Body.Mercury, venus: Astronomy.Body.Venus, earth: Astronomy.Body.Earth, mars: Astronomy.Body.Mars,
  jupiter: Astronomy.Body.Jupiter, saturn: Astronomy.Body.Saturn, uranus: Astronomy.Body.Uranus, neptune: Astronomy.Body.Neptune,
  pluto: Astronomy.Body.Pluto,
};
const GALILEAN = ['io', 'europa', 'ganymede', 'callisto'] as const;

// ─── Recorded paths and fitted orbits ────────────────────────

interface SolarData {
  moons: Record<string, MoonOrbit>;
  tracks: Record<string, TrackSegment[]>;
  orbiters: Record<string, OrbiterPath>;
}
let data: SolarData = { moons: {}, tracks: {}, orbiters: {} };

/** Called once by loadSolarData(), or by a test. */
export function setSolarData(next: SolarData): void {
  data = next;
  positions.clear();
}

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

let loading: Promise<void> | null = null;
export function loadSolarData(): Promise<void> {
  loading ??= Promise.all(['moons', 'tracks', 'orbiters'].map(name => fetchJson(`/data/solar/${name}.json`)))
    .then(([moons, tracks, orbiters]) => setSolarData({ moons: moons.orbits, tracks: tracks.tracks, orbiters: orbiters.orbiters }))
    .catch(err => {
      loading = null; // a later visit may try again
      throw err;
    });
  return loading;
}

let loadingPast: Promise<void> | null = null;
/** The paths of missions that are over: only for those who ask. */
export function loadPastTracks(): Promise<void> {
  loadingPast ??= Promise.all([loadSolarData(), fetchJson('/data/solar/past-tracks.json')])
    .then(([, past]) => setSolarData({ ...data, tracks: { ...data.tracks, ...past.tracks } }))
    .catch(err => {
      loadingPast = null;
      throw err;
    });
  return loadingPast;
}

// ─── Time ────────────────────────────────────────────────────

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86400000;

/** Days since J2000 in terrestrial time, which all of the theories run on. */
export const terrestrialDays = (date: Date): number => Astronomy.MakeTime(date).tt;
const dayNumber = (isoDate: string): number => (Date.parse(isoDate) - J2000_MS) / DAY_MS;
/** Good to 80 seconds: enough for display. */
export const dateOfDays = (days: number): Date => new Date(J2000_MS + days * DAY_MS);

// ─── Positions ───────────────────────────────────────────────

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const SUN: Vec3 = [0, 0, 0];

/** Position relative to the world it orbits (or to the Sun). Null when it is not known for this time. */
export function offsetFromHost(id: string, days: number): Vec3 | null {
  const time = Astronomy.AstroTime.FromTerrestrialTime(days);
  if (id === 'moon') return toKm(Astronomy.GeoMoon(time));
  if ((GALILEAN as readonly string[]).includes(id)) {
    return toKm(Astronomy.JupiterMoons(time)[id as (typeof GALILEAN)[number]]);
  }
  if (id in data.moons) return moonOffset(data.moons[id], days);
  if (id in data.orbiters) return orbiterOffset(data.orbiters[id], days);
  const found = id in data.tracks ? trackPosition(data.tracks[id], days) : null;
  return found && found.center === hostOf(id, days) ? found.r : null;
}

function compute(id: string, days: number): Vec3 | null {
  if (id === 'sun') return SUN;
  if (id in PLANETS) return toKm(Astronomy.HelioVector(PLANETS[id], Astronomy.AstroTime.FromTerrestrialTime(days)));
  const host = hostOf(id, days);
  if (host) {
    const [center, offset] = [positionOf(host, days), offsetFromHost(id, days)];
    return center && offset && add(center, offset);
  }
  if (!(id in data.tracks)) return null;
  const found = trackPosition(data.tracks[id], days);
  if (found) {
    const center = positionOf(found.center, days);
    return center && add(center, found.r);
  }
  return null;
}

// One frame asks for the same body many times
const positions = new Map<string, Vec3 | null>();
let computedFor = NaN;

export function positionOf(id: string, days: number): Vec3 | null {
  if (days !== computedFor) {
    positions.clear();
    computedFor = days;
  }
  const known = positions.get(id);
  if (known !== undefined) return known;
  const position = compute(id, days);
  if (computedFor === days) positions.set(id, position);
  return position;
}

/** The planet that a spacecraft is passing or orbiting closely; null in open space. */
export function nearbyWorld(id: string, days: number): string | null {
  const orbit = orbitOn(id, days);
  if (orbit) return offsetFromHost(id, days) && orbit.world;
  const center = id in data.tracks ? trackPosition(data.tracks[id], days)?.center : undefined;
  return center && center !== 'sun' ? center : null;
}

/** First and last day of a recorded path; null for bodies known at all times. */
export function recordedSpan(id: string): [number, number] | null {
  const segments = data.tracks[id];
  if (!segments) return null;
  return [Math.min(...segments.map(({ t }) => t[0])), Math.max(...segments.map(({ t }) => t[t.length - 1]))];
}

/** The orbit a spacecraft is in on this day; null while it is still travelling, and once it is gone. */
function orbitOn(id: string, days: number): NonNullable<SolarBody['inOrbit']> | null {
  const orbit = getBody(id)?.inOrbit;
  if (!orbit || days < dayNumber(orbit.since)) return null;
  return orbit.until && days > dayNumber(orbit.until) ? null : orbit;
}

/** The world a body goes around; null for the Sun. */
export const hostOf = (id: string, days: number): string | null => getBody(id)?.parent ?? orbitOn(id, days)?.world ?? null;

/** Set while a spacecraft is known to be at a world, but not where in its orbit. It is then shown at that world. */
export function arrival(id: string, days: number): { world: string; note: string } | null {
  const orbit = orbitOn(id, days);
  return orbit && !offsetFromHost(id, days) ? { world: orbit.world, note: `In orbit around ${getBody(orbit.world)!.name}` } : null;
}

/** When the trip to its destination ended, for spacecraft that have arrived. */
export function arrivalDay(id: string): number | null {
  const orbit = getBody(id)?.inOrbit;
  return orbit ? dayNumber(orbit.since) : null;
}

const MINUTE = 1 / 1440;
/** km per second, relative to the world it orbits, or to the Sun. */
export function velocityOf(id: string, days: number): Vec3 | null {
  const host = hostOf(id, days);
  const at = (t: number) => (host ? offsetFromHost(id, t) : compute(id, t));
  const [before, after] = [at(days - MINUTE), at(days + MINUTE)];
  if (!before || !after) return null;
  return [0, 1, 2].map(k => (after[k] - before[k]) / 120) as Vec3;
}

export const distanceKm = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
