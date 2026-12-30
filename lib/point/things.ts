/**
 * things.ts
 *
 * What there is in the sky over a place at a moment, and what one thing is, in
 * words. Directions are on the ground axes of phone-pose.ts.
 */

import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import { CATEGORY_TYPES, type CatalogEntry } from '../catalog';
import { count, formatDistance, lightTime } from '../distance-words';
import { eciToJ2000, j2000ToEci, length, sunlitFraction, sunPosition, type Vec3 } from '../frames';
import { getStateVector, isSkyDark, MIN_VIEWING_ELEVATION, predictPasses } from '../satellite-engine';
import type { StarDistance } from '../tonight/cards';
import { CRAFTS, followPass, LocalSky, moonIn, planetsIn, starDirection, sunIn, type Craft, type NamedStar, type Pass, type Place, type SkySpot } from '../tonight/evening';
import { moonPhaseWords } from '../sky-words';
import { lightLeft } from '../tonight/words';
import { constellationOf } from './constellations';
import { eyeNote, type EyeNote } from './eye';
import { towards } from './phone-pose';

export type Kind = 'station' | 'satellite' | 'planet' | 'moon' | 'sun' | 'star';

export interface Thing {
  /** "planet-Jupiter", "star-Sirius", "station-25544" */
  id: string;
  kind: Kind;
  name: string;
  direction: THREE.Vector3;
  elevation: number;
  /** Null for satellites, whose brightness nobody can foretell. */
  magnitude: number | null;
}

/** Name, right ascension, declination, magnitude, and light-years where they are known well. */
export type BrightStar = [name: string, ra: number, dec: number, magnitude: number, lightYears: number | null];

const SAME_PLACE = 0.2; // degrees: the companion of a double star

/** Stars whose distance is known, and the famous ones that are too far away for that. The brightest first. */
export function gatherStars(measured: StarDistance[], named: NamedStar[]): BrightStar[] {
  const isNew = ([name, ra, dec]: NamedStar) => !measured.some(other =>
    other[0] === name || Math.hypot((other[1] - ra) * Math.cos((dec * Math.PI) / 180), other[2] - dec) < SAME_PLACE);
  return [...measured, ...named.filter(isNew).map((star): BrightStar => [...star, null])].sort((a, b) => a[3] - b[3]);
}

/** A direction on the axes of the equator of date, as seen from here. */
export function directionIn(sky: LocalSky, v: Vec3, out = new THREE.Vector3()): THREE.Vector3 {
  const { east, up, north } = sky;
  const on = (axis: Vec3) => v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
  return out.set(on(east), on(up), -on(north)).normalize();
}

/** Turns the axes of star catalogues, J2000, into ground axes. */
export function starsToGround(sky: LocalSky, out = new THREE.Matrix4()): THREE.Matrix4 {
  const [x, y, z] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).map(axis => directionIn(sky, j2000ToEci(axis, sky.at)));
  return out.makeBasis(x, y, z);
}

const thingAt = (id: string, kind: Kind, name: string, { azimuth, elevation }: SkySpot, magnitude: number | null): Thing =>
  ({ id, kind, name, direction: towards(azimuth, elevation), elevation, magnitude });

const PLANETS_SHOWN = 6.5; // magnitude

/** The Sun, the Moon and the planets. */
export function bodiesIn(sky: LocalSky): Thing[] {
  const moon = moonIn(sky);
  return [
    thingAt('sun', 'sun', 'Sun', sunIn(sky), null),
    thingAt('moon', 'moon', 'Moon', moon, moon.magnitude),
    ...planetsIn(sky).filter(({ magnitude }) => magnitude < PLANETS_SHOWN).map(planet => thingAt(`planet-${planet.name}`, 'planet', planet.name, planet, planet.magnitude)),
  ];
}

export const starsIn = (sky: LocalSky, stars: BrightStar[]): Thing[] =>
  stars.map(([name, ra, dec, magnitude]) => thingAt(`star-${name}`, 'star', name, sky.spotOf(j2000ToEci(starDirection(ra, dec), sky.at)), magnitude));

export function stationIn(sky: LocalSky, craft: Craft): Thing | null {
  const state = getStateVector(craft, sky.at);
  if (!state) return null;
  const away = state.r.map((x, i) => x - sky.origin[i]) as Vec3;
  return { id: `station-${craft.noradId}`, kind: 'station', name: craft.name, direction: directionIn(sky, away), elevation: sky.spotOf(away).elevation, magnitude: null };
}

export const stationsIn = (sky: LocalSky): Thing[] => CRAFTS.flatMap(craft => stationIn(sky, craft) ?? []);

export const craftOf = (id: string): Craft | null => CRAFTS.find(({ noradId }) => id === `station-${noradId}`) ?? null;

// ─── The next pass ───────────────────────────────────────────

/** Orbits are not known well for longer. */
const DAYS_AHEAD = 5;

/** The next time that a station can be seen from here, which may be now; null if there is none in the next days. */
export function nextPass(place: Place, craft: Craft, from: Date): Pass | null {
  const earlier = new Date(from.getTime() - 12 * 60_000); // so that one which has begun is found from its start
  const passes = predictPasses(craft.noradId, place.lat, place.lon, { from: earlier, hours: DAYS_AHEAD * 24, minElevation: MIN_VIEWING_ELEVATION, visibleOnly: true, limit: 2 });
  return passes.flatMap(pass => followPass(place, craft, pass) ?? []).find(({ last }) => last.at > from) ?? null;
}

const RISE_DAYS = 2;

/** When something in the sky that is down now next comes over the horizon; null if it never does here. */
export function nextRise({ kind, name }: Pick<Thing, 'kind' | 'name'>, stars: BrightStar[], { lat, lon }: Place, from: Date): Date | null {
  let body = name as Astronomy.Body;
  if (kind === 'star') {
    const [, ra, dec, , lightYears] = stars.find(([star]) => star === name)!;
    body = Astronomy.Body.Star1;
    Astronomy.DefineStar(body, ra / 15, dec, lightYears ?? 1000);
  }
  return Astronomy.SearchRiseSet(body, new Astronomy.Observer(lat, lon, 0), +1, from, RISE_DAYS)?.date ?? null;
}

// ─── In words ────────────────────────────────────────────────

export interface Description {
  title: string;
  /** "Planet", "Communications satellite" */
  kind: string;
  facts: string[];
  eye: EyeNote | null;
}

const KM_PER_AU = Astronomy.KM_PER_AU;

function describeBody({ id, name, kind, magnitude, elevation }: Thing, sky: LocalSky, sunElevation: number): Description {
  const { geo_dist, phase_fraction } = Astronomy.Illumination(name as Astronomy.Body, sky.at);
  const km = geo_dist * KM_PER_AU;
  const isMoon = id === 'moon';
  return {
    title: name,
    kind: isMoon ? moonPhaseWords(Astronomy.MoonPhase(sky.at)) : kind === 'planet' ? 'Planet' : 'Star',
    facts: [
      `${formatDistance(km)} away`,
      isMoon ? `${Math.round(phase_fraction * 100)}% of its face is lit` : `Its light left ${lightTime(km)} ago`,
    ],
    eye: eyeNote(magnitude ?? 0, sunElevation, elevation),
  };
}

function describeSun(sky: LocalSky): Description {
  const km = length(sky.vectorTo(Astronomy.Body.Sun));
  return { title: 'Sun', kind: 'Our star', facts: [`${formatDistance(km)} away`, `Its light left ${lightTime(km)} ago`], eye: { isVisible: false, text: 'Never look at it without eclipse glasses' } };
}

function describeStar(thing: Thing, sky: LocalSky, stars: BrightStar[], sunElevation: number): Description {
  const star = stars.find(([name]) => name === thing.name)!;
  const [, ra, dec, magnitude, lightYears] = star;
  return {
    title: thing.name,
    kind: `Star in ${constellationOf(ra / 15, dec)}`,
    facts: lightYears === null
      ? ['Its distance is only roughly known']
      : [`${count(lightYears, lightYears < 20 ? 1 : 0)} light-years away`, `Its light left in the year ${lightLeft(lightYears, sky.at)}`],
    eye: eyeNote(magnitude, sunElevation, thing.elevation),
  };
}

const upAndAway = (distanceKm: number, heightKm: number): string[] => [`${count(distanceKm)} km away`, `Flies ${count(heightKm)} km up`];
const EARTH_RADIUS = 6371;

function describeStation(thing: Thing, sky: LocalSky): Description {
  const craft = craftOf(thing.id)!;
  const { r } = getStateVector(craft, sky.at)!;
  const { lat, lon } = sky.place;
  const isLit = sunlitFraction(r, sunPosition(sky.at)) > 0.5;
  const isDark = isSkyDark(lat, lon, sky.at);
  const eye: EyeNote = !isLit
    ? { isVisible: false, text: 'It is in the Earth’s shadow now, so it cannot be seen' }
    : isDark
      ? { isVisible: true, text: 'Look now: you can see it without a telescope' }
      : { isVisible: false, text: 'It is there, but the sky is too light to see it now' };
  return {
    title: thing.name,
    kind: craft.noradId === 20580 ? 'Telescope in orbit' : 'People live on board',
    facts: upAndAway(length(r.map((x, i) => x - sky.origin[i]) as Vec3), length(r) - EARTH_RADIUS),
    eye,
  };
}

/** A satellite of the long list. */
export function describeSatellite({ name, category, line1 }: CatalogEntry, distanceKm: number, heightKm: number, isLit: boolean, isDark: boolean): Description {
  const twoDigits = Number(line1.slice(9, 11));
  const kind = CATEGORY_TYPES[category];
  return {
    title: name,
    kind: kind.charAt(0) + kind.slice(1).toLowerCase(),
    facts: [...upAndAway(distanceKm, heightKm), ...(line1.slice(9, 11).trim() ? [`Launched in ${twoDigits < 57 ? 2000 + twoDigits : 1900 + twoDigits}`] : [])],
    eye: {
      isVisible: false,
      text: !isLit ? 'In the Earth’s shadow now' : isDark ? 'Lit by the Sun, but usually too faint for the eye' : 'Too faint for the eye by day',
    },
  };
}

export function describe(thing: Thing, sky: LocalSky, stars: BrightStar[], sunElevation: number): Description {
  switch (thing.kind) {
    case 'sun': return describeSun(sky);
    case 'star': return describeStar(thing, sky, stars, sunElevation);
    case 'station': return describeStation(thing, sky);
    default: return describeBody(thing, sky, sunElevation);
  }
}

/** The constellation that a direction on ground axes lies in. */
export function constellationAt(direction: THREE.Vector3, sky: LocalSky): string {
  const { east, up, north } = sky;
  const eci = [0, 1, 2].map(k => direction.x * east[k] + direction.y * up[k] - direction.z * north[k]) as Vec3;
  const [x, y, z] = eciToJ2000(eci, sky.at);
  return constellationOf((Math.atan2(y, x) * 12) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI);
}
