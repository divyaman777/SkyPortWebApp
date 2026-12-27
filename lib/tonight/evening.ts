/**
 * evening.ts
 *
 * What there is to see from a place: passes of space stations, planets, the Moon
 * and stars, and when it is dark enough for them. Everything is worked out on the
 * visitor's device from the orbits.
 */

import * as Astronomy from 'astronomy-engine';
import { dot, j2000ToEci, length, sunlitFraction, sunPosition, type Vec3 } from '../frames';
import { getStateVector, lookAnglesFrom, MIN_VIEWING_ELEVATION, observerAxes, predictPasses, type PassPrediction } from '../satellite-engine';

export interface Place { lat: number; lon: number }

/** Compass direction and height in degrees. */
export interface SkySpot { azimuth: number; elevation: number }

// ─── Passes ──────────────────────────────────────────────────

export interface TrackPoint extends SkySpot {
  at: Date;
  distanceKm: number;
  /** 1 in full sunlight, 0 in the Earth's shadow. */
  sunlit: number;
  /** Smaller is brighter. Null where nobody has measured how bright the craft is. */
  magnitude: number | null;
}

interface Craft {
  noradId: number;
  name: string;
  /** "The space station" in the middle of a sentence. */
  the: string;
  /** Brightness 1,000 km away and half lit, from years of sightings (heavens-above.com). */
  standardMagnitude: number | null;
  /** How gladly people go outside for it. */
  appeal: number;
}

const CRAFTS: Craft[] = [
  { noradId: 25544, name: 'Space station', the: 'the space station', standardMagnitude: -1.8, appeal: 0.35 },
  { noradId: 48274, name: 'China’s space station', the: 'China’s space station', standardMagnitude: null, appeal: 0.1 },
  { noradId: 20580, name: 'Hubble', the: 'the Hubble telescope', standardMagnitude: null, appeal: 0 },
];

export interface Pass {
  kind: 'pass';
  craft: Craft;
  /** From the horizon to where it sets or fades, a point every few seconds. */
  track: TrackPoint[];
  /** The moments that count, among the track's points above 10 degrees. */
  first: TrackPoint;
  highest: TrackPoint;
  last: TrackPoint;
  /** It fades in the middle of the sky, because it flies into the Earth's shadow. */
  fades: boolean;
}

const TRACK_STEP_MS = 4000;
const SEARCH_HOURS = 3 * 24; // for so long, the station keeps to its times within seconds, unless it fires its engines
const WAIT_PENALTY = 0.22; // for each day until then

/** Magnitude at a distance, for the part of it that is lit as seen from here. */
function magnitudeOf(standard: number, distanceKm: number, cosPhase: number): number {
  const litShare = Math.max(0.02, (1 + cosPhase) / 2);
  return standard - 15.75 + 2.5 * Math.log10(distanceKm ** 2 / litShare);
}

function trackPoint({ lat, lon }: Place, craft: Craft, at: Date): TrackPoint | null {
  const state = getStateVector(craft, at);
  if (!state) return null;
  const { origin } = observerAxes(lat, lon, at);
  const sun = sunPosition(at);
  const toHere = state.r.map((x, i) => origin[i] - x) as Vec3;
  const toSun = state.r.map((x, i) => sun[i] - x) as Vec3;
  const distanceKm = length(toHere);
  const cosPhase = dot(toHere, toSun) / (distanceKm * length(toSun));
  return {
    at,
    distanceKm,
    ...lookAnglesFrom(lat, lon, state.r, at),
    sunlit: sunlitFraction(state.r, sun),
    magnitude: craft.standardMagnitude === null ? null : magnitudeOf(craft.standardMagnitude, distanceKm, cosPhase),
  };
}

const isLit = (point: TrackPoint) => point.sunlit > 0.5;

export function followPass(place: Place, craft: Craft, { start, end }: Pick<PassPrediction, 'start' | 'end'>): Pass | null {
  const points: TrackPoint[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += TRACK_STEP_MS) {
    const point = trackPoint(place, craft, new Date(t));
    if (point && point.elevation > 0) points.push(point);
  }
  const isDark = (point: TrackPoint) => sunElevation(place, point.at) < DUSK;
  const seen = points.filter(point => isLit(point) && isDark(point) && point.elevation >= MIN_VIEWING_ELEVATION);
  if (seen.length < 2) return null;
  const lit = points.filter(point => point.sunlit > 0);
  const [first, last] = [seen[0], seen.at(-1)!];
  const after = points[points.indexOf(last) + 1];
  return {
    kind: 'pass',
    craft,
    track: lit,
    first,
    last,
    highest: seen.reduce((best, point) => (point.elevation > best.elevation ? point : best)),
    fades: !!after && !isLit(after),
  };
}

/** Of each craft the pass that is most worth waiting for: high up and soon. The best of them all comes first. */
export function bestPasses(place: Place, from: Date): Pass[] {
  const worth = ({ highest, craft, first }: Pass) =>
    highest.elevation / 90 + craft.appeal - (WAIT_PENALTY * (first.at.getTime() - from.getTime())) / 86_400_000;
  return CRAFTS.flatMap(craft =>
    predictPasses(craft.noradId, place.lat, place.lon, { from, hours: SEARCH_HOURS, minElevation: MIN_VIEWING_ELEVATION, visibleOnly: true })
      .flatMap(pass => followPass(place, craft, pass) ?? [])
      .filter(pass => pass.last.at > from)
      .reduce<Pass | null>((best, pass) => (!best || worth(pass) > worth(best) ? pass : best), null) ?? [])
    .sort((a, b) => worth(b) - worth(a));
}

// ─── Planets, the Moon and stars ─────────────────────────────

export interface SkyBody extends SkySpot {
  name: string;
  magnitude: number;
}

/** Directions of the sky at one place and moment. */
export class LocalSky {
  private readonly north: Vec3;
  private readonly east: Vec3;
  readonly up: Vec3;
  /** From the middle of the Earth to here, km. */
  readonly origin: Vec3;

  constructor(readonly place: Place, readonly at: Date) {
    const { origin, up } = observerAxes(place.lat, place.lon, at);
    const flat = Math.hypot(up[0], up[1]) || 1e-9;
    this.origin = origin;
    this.up = up;
    this.east = [-up[1] / flat, up[0] / flat, 0];
    this.north = [up[1] * this.east[2] - up[2] * this.east[1], up[2] * this.east[0] - up[0] * this.east[2], up[0] * this.east[1] - up[1] * this.east[0]];
  }

  /** @param v towards something infinitely far away, on the axes of the equator of date */
  spotOf(v: Vec3): SkySpot {
    const size = length(v);
    const azimuth = (Math.atan2(dot(v, this.east), dot(v, this.north)) * 180) / Math.PI;
    return { azimuth: (azimuth + 360) % 360, elevation: (Math.asin(dot(v, this.up) / size) * 180) / Math.PI };
  }

  /** From here to a body of the solar system, km. The Moon is so near that it makes a difference where on Earth one stands. */
  vectorTo(body: Astronomy.Body): Vec3 {
    const v = Astronomy.GeoVector(body, this.at, true);
    const eci = j2000ToEci([v.x, v.y, v.z].map(x => x * Astronomy.KM_PER_AU) as Vec3, this.at);
    return eci.map((x, i) => x - this.origin[i]) as Vec3;
  }

  spotOfBody(body: Astronomy.Body): SkySpot {
    return this.spotOf(this.vectorTo(body));
  }
}

const BODIES = ['Venus', 'Jupiter', 'Mars', 'Saturn', 'Mercury'] as const;

export const planetsIn = (sky: LocalSky): SkyBody[] =>
  BODIES.map(name => ({ name, magnitude: Astronomy.Illumination(Astronomy.Body[name], sky.at).mag, ...sky.spotOfBody(Astronomy.Body[name]) }));

export const moonIn = (sky: LocalSky): SkyBody =>
  ({ name: 'Moon', magnitude: Astronomy.Illumination(Astronomy.Body.Moon, sky.at).mag, ...sky.spotOfBody(Astronomy.Body.Moon) });

export const sunIn = (sky: LocalSky): SkySpot => sky.spotOfBody(Astronomy.Body.Sun);

export const sunElevation = ({ lat, lon }: Place, at: Date): number => lookAnglesFrom(lat, lon, sunPosition(at), at).elevation;

/** A planet. */
export interface Sight {
  kind: 'sight';
  at: Date;
  body: SkyBody;
}

/** The Moon, close up. */
export interface MoonView {
  kind: 'moon';
  at: Date;
  body: SkyBody;
}

export interface Figure {
  kind: 'figure';
  at: Date;
  name: string;
  spot: SkySpot;
  /** From star to star, right ascension and declination in turn. */
  lines: number[][];
  /** Its brightest star, if that is among the brightest of the sky. */
  star: string | null;
  /** When it stands highest, if that is in the hours of darkness. */
  highestAt: Date | null;
}

export interface CrowdMember {
  name: string;
  isStarlink: boolean;
  /** Where it is every few seconds, from the moment of the picture on: km on the axes of the equator. */
  track: Vec3[];
}

/** Every active satellite over the horizon. */
export interface Crowd {
  kind: 'crowd';
  at: Date;
  members: CrowdMember[];
  starlinks: number;
}

/** A star whose light set out when somebody was born. */
export interface BirthStar {
  kind: 'birth-star';
  at: Date;
  body: SkyBody;
  /** Right ascension and declination. */
  place: [ra: number, dec: number];
  lightYears: number;
  birthYear: number;
  /** The year in which the light of tonight left the star. */
  leftIn: number;
}

/** There is no night to speak of: the time when the Sun stands lowest. */
export interface WhiteNight {
  kind: 'white-night';
  at: Date;
  sunElevation: number;
}

export type Evening = Pass | Sight | MoonView | Figure | Crowd | BirthStar | WhiteNight;

const DUSK = -6; // the Sun's height when satellites and the first stars come out
const DARK = -12;
const LATEST_LOOK_HOURS = 24;
const STEP_MS = 10 * 60_000;
/** Not everybody goes outside after this many hours of darkness. */
const EVENING_HOURS = 4;

/** The brightest stars: [name, right ascension, declination, magnitude], J2000. */
export type NamedStar = [name: string, ra: number, dec: number, magnitude: number];

export function starDirection(ra: number, dec: number): Vec3 {
  const [a, d] = [(ra * Math.PI) / 180, (dec * Math.PI) / 180];
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}

/** The dark hours of the coming night, every ten minutes. */
export interface DarkHours {
  /** The first few, when most people are still up. */
  evening: Date[];
  night: Date[];
  /** When the Sun stands lowest. */
  deepest: { at: Date; sunElevation: number };
}

export function darkHours(place: Place, from: Date): DarkHours {
  const first = Math.ceil(from.getTime() / STEP_MS) * STEP_MS; // whole tens of minutes read better
  const times = Array.from({ length: (LATEST_LOOK_HOURS * 3_600_000) / STEP_MS }, (_, k) => new Date(first + k * STEP_MS));
  const heights = times.map(at => sunElevation(place, at));
  const lowest = heights.indexOf(Math.min(...heights));
  const deepest = { at: times[lowest], sunElevation: heights[lowest] };
  if (heights[lowest] > DUSK) return { evening: [], night: [], deepest };

  const limit = Math.min(-0.1 + Math.max(DARK, heights[lowest] + 0.5), DUSK); // where it never gets quite dark, dusk must do
  const start = heights.findIndex(height => height <= limit);
  const end = heights.findIndex((height, k) => k > start && height > limit);
  const night = times.slice(start, end === -1 ? undefined : end); // not the night after it as well
  return { evening: night.filter(at => at.getTime() - times[start].getTime() <= EVENING_HOURS * 3_600_000), night, deepest };
}
