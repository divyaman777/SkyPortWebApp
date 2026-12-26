/**
 * sky-watch.ts
 *
 * What an observer has above them: every satellite over the horizon, a few
 * worth naming, and when a bright one can next be seen with the naked eye.
 */

import { CATEGORY_TYPES, toSatellite } from './catalog';
import { catalogAt } from './catalog-positions';
import type { Vec3 } from './frames';
import type { ObserverLocation } from './observer-location';
import type { Satellite, SatelliteCategory } from './satellite-data';
import {
  getStateVector, getTLE, isVisibleFrom, lookAnglesFrom, MIN_VIEWING_ELEVATION, observerAxes, predictPasses,
  type LookAngles, type PassPrediction, type PassSearch,
} from './satellite-engine';
import { isStarlink } from './starlink-links';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compass = (azimuth: number): string => COMPASS[Math.round(azimuth / 45) % 8];

// ─── Everything above the horizon ────────────────────────────

export interface OverheadSatellite extends LookAngles {
  name: string;
  noradId: number;
  /** "Weather Satellite" */
  type: string;
  distanceKm: number;
  /** The full satellite, ready to be selected. */
  open: () => Satellite;
}

export interface SkySurvey {
  total: number;
  starlinks: number;
  byCategory: Partial<Record<SatelliteCategory, number>>;
  /** Up to MAX_HIGHLIGHTS satellites, the highest first. */
  highlights: OverheadSatellite[];
  /** False while only the few hand-modelled satellites could be checked. */
  isComplete: boolean;
}

const MAX_HIGHLIGHTS = 5;
const MAX_STARLINKS = 2; // or there would be little else on the list
const DOCKED_KM = 20;

interface Candidate {
  name: string;
  noradId: number;
  type: string;
  r: Vec3;
  sinElevation: number;
  isTracked: boolean;
  open: () => Satellite;
}

export function surveySky(observer: ObserverLocation, date: Date, tracked: Satellite[]): SkySurvey {
  const { origin, up } = observerAxes(observer.lat, observer.lon, date);
  const distanceTo = (r: Vec3) => Math.hypot(r[0] - origin[0], r[1] - origin[1], r[2] - origin[2]);
  const sinElevationOf = (r: Vec3) =>
    ((r[0] - origin[0]) * up[0] + (r[1] - origin[1]) * up[1] + (r[2] - origin[2]) * up[2]) / distanceTo(r);
  const byCategory: SkySurvey['byCategory'] = {};
  const count = (category: SatelliteCategory) => { byCategory[category] = (byCategory[category] ?? 0) + 1; };
  const candidates: Candidate[] = [];
  const minSine = Math.sin((MIN_VIEWING_ELEVATION * Math.PI) / 180);
  let starlinks = 0;

  for (const satellite of tracked) {
    const state = getStateVector(satellite, date);
    if (!state) continue;
    const sinElevation = sinElevationOf(state.r);
    if (sinElevation <= 0) continue;
    count(satellite.category);
    if (sinElevation > minSine) {
      const { name, noradId, type = CATEGORY_TYPES[satellite.category] } = satellite;
      candidates.push({ name, noradId, type, r: state.r, sinElevation, isTracked: true, open: () => satellite });
    }
  }

  const catalog = catalogAt(date);
  const r: Vec3 = [0, 0, 0];
  catalog?.entries.forEach((entry, i) => {
    if (!catalog.read(i, r)) return;
    const sinElevation = sinElevationOf(r);
    if (sinElevation <= 0) return;
    count(entry.category);
    if (isStarlink(entry.name)) starlinks++;
    if (sinElevation > minSine) {
      const { name, noradId, category } = entry;
      candidates.push({ name, noradId, type: CATEGORY_TYPES[category], r: [...r], sinElevation, isTracked: false, open: () => toSatellite(entry) });
    }
  });

  return {
    total: Object.values(byCategory).reduce((sum, n) => sum + n, 0),
    starlinks,
    byCategory,
    highlights: pickHighlights(candidates).map(({ name, noradId, type, r, open }) =>
      ({ name, noradId, type, open, distanceKm: distanceTo(r), ...lookAnglesFrom(observer.lat, observer.lon, r, date) })),
    isComplete: catalog !== null,
  };
}

/** The best-known ones that are up, then the highest; ships docked to a listed one are left out. */
function pickHighlights(candidates: Candidate[]): Candidate[] {
  const highestFirst = (a: Candidate, b: Candidate) => b.sinElevation - a.sinElevation;
  const ranked = [...candidates].sort((a, b) => Number(b.isTracked) - Number(a.isTracked) || highestFirst(a, b));
  const picked: Candidate[] = [];
  let starlinks = 0;
  for (const candidate of ranked) {
    if (picked.length === MAX_HIGHLIGHTS) break;
    if (isStarlink(candidate.name) && starlinks === MAX_STARLINKS) continue;
    const isDocked = picked.some(other =>
      Math.hypot(other.r[0] - candidate.r[0], other.r[1] - candidate.r[1], other.r[2] - candidate.r[2]) < DOCKED_KM);
    if (isDocked) continue;
    if (isStarlink(candidate.name)) starlinks++;
    picked.push(candidate);
  }
  return picked.sort(highestFirst);
}

// ─── What the naked eye can see ──────────────────────────────

/** The satellites that are reliably bright; most of the others never are. */
const BRIGHT_SATELLITES = [
  { name: 'ISS', noradId: 25544 },
  { name: 'TIANGONG', noradId: 48274 },
  { name: 'HUBBLE', noradId: 20580 },
];

export interface NamedPass extends PassPrediction {
  name: string;
}

export interface Sighting extends LookAngles {
  name: string;
}

/** Changes when an orbit that the passes follow from arrives or is replaced; empty while none is known. */
export const brightOrbits = (): string => BRIGHT_SATELLITES.map(({ noradId }) => getTLE(noradId)?.line1 ?? '').join('');

const brightPasses = (observer: ObserverLocation, search: PassSearch): NamedPass[] =>
  BRIGHT_SATELLITES
    .flatMap(({ name, noradId }) =>
      predictPasses(noradId, observer.lat, observer.lon, { minElevation: MIN_VIEWING_ELEVATION, ...search })
        .map(pass => ({ ...pass, name })))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

export const upcomingPasses = (observer: ObserverLocation, from: Date, hours: number): NamedPass[] =>
  brightPasses(observer, { from, hours });

/** The next pass that can be seen without a telescope, if any within `days`. */
export const nextVisiblePass = (observer: ObserverLocation, from: Date, days: number): NamedPass | null =>
  brightPasses(observer, { from, hours: days * 24, visibleOnly: true, limit: 1 })[0] ?? null;

/** Bright satellites that can be seen at this very moment, if the sky is clear. */
export function visibleNow(observer: ObserverLocation, date: Date): Sighting[] {
  return BRIGHT_SATELLITES.flatMap(({ name, noradId }) => {
    const state = getStateVector({ noradId }, date);
    if (!state || !isVisibleFrom(observer.lat, observer.lon, state.r, date)) return [];
    return [{ name, ...lookAnglesFrom(observer.lat, observer.lon, state.r, date) }];
  });
}
