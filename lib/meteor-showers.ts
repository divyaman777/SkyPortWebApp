/**
 * meteor-showers.ts
 *
 * When meteor showers come, where in the sky they come from and what an
 * observer can expect. The table is the International Meteor Organization's
 * working list (Meteor Shower Calendar 2027, Tables 5 and 6); the comets and
 * asteroids behind the showers are from the IAU Meteor Data Center.
 */

import * as Astronomy from 'astronomy-engine';
import { j2000ToEci, moonPosition, sunPosition, type Vec3 } from './frames';
import table from './meteor-showers.json';
import type { ObserverLocation } from './observer-location';
import { lookAnglesFrom, type LookAngles } from './satellite-engine';

type MonthDay = [month: number, day: number];

export interface MeteorShower {
  id: string;
  name: string;
  start: MonthDay;
  end: MonthDay;
  /** Where the Sun stands along the ecliptic at the peak, degrees, J2000: the same every year. */
  peakSunLongitude: number;
  /** The point the meteors seem to come from, at the peak: right ascension and declination, degrees. */
  radiant: [number, number];
  speedKmS: number;
  /** How many times more meteors there are for each step in brightness that they are fainter. */
  populationIndex: number;
  /** Meteors an hour at the peak, with a perfectly dark sky and the radiant overhead; null where it changes from year to year. */
  hourlyRate: number | null;
  /** Where the dust comes from, if that is settled. */
  parent?: string;
  /** The same body in the solar system view. */
  parentId?: string;
  /** Where the radiant is on other nights: month, day, right ascension, declination. */
  nightly: [number, number, number, number][];
}

export const METEOR_SHOWERS = table as MeteorShower[];

const DAY_MS = 86_400_000;
const YEAR_DAYS = 365.25;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const PRECESSION_PER_YEAR = 0.0139697; // degrees along the ecliptic
const SUN_PER_DAY = 360 / YEAR_DAYS;
const OBLIQUITY = 23.4392911; // J2000
const rad = Astronomy.DEG2RAD;

const turn = (degrees: number): number => ((degrees % 360) + 360) % 360;
const sincePrecession = (date: Date): number => ((date.getTime() - J2000_MS) / DAY_MS / YEAR_DAYS) * PRECESSION_PER_YEAR;

// ─── When ────────────────────────────────────────────────────

const dayNumber = ([month, day]: MonthDay): number => month * 100 + day;

export function isActive({ start, end }: MeteorShower, date: Date): boolean {
  const [today, first, last] = [dayNumber([date.getUTCMonth() + 1, date.getUTCDate()]), dayNumber(start), dayNumber(end)];
  return first <= last ? today >= first && today <= last : today >= first || today <= last;
}

/** The strongest first. */
export const activeShowers = (date: Date): MeteorShower[] =>
  METEOR_SHOWERS.filter(shower => isActive(shower, date)).sort((a, b) => (b.hourlyRate ?? 0) - (a.hourlyRate ?? 0));

const SEARCH_MARGIN_DAYS = 5; // the Sun's pace changes with the seasons

/** The first peak after a date. */
export function nextPeak({ peakSunLongitude }: MeteorShower, after: Date): Date {
  const target = turn(peakSunLongitude + sincePrecession(after));
  const waitDays = turn(target - Astronomy.SunPosition(after).elon) / SUN_PER_DAY;
  const search = (days: number) =>
    Astronomy.SearchSunLongitude(target, new Date(after.getTime() + (days - SEARCH_MARGIN_DAYS) * DAY_MS), 2 * SEARCH_MARGIN_DAYS)!.date;
  const peak = search(waitDays);
  return peak < after ? search(waitDays + YEAR_DAYS) : peak;
}

const MAJOR_RATE = 10;

/** The next ones worth staying up for. */
export const nextMajorShowers = (after: Date, count: number): { shower: MeteorShower; peak: Date }[] =>
  METEOR_SHOWERS.filter(({ hourlyRate }) => (hourlyRate ?? 0) >= MAJOR_RATE)
    .map(shower => ({ shower, peak: nextPeak(shower, after) }))
    .sort((a, b) => a.peak.getTime() - b.peak.getTime())
    .slice(0, count);

// ─── Where ───────────────────────────────────────────────────

const toVector = (ra: number, dec: number): Vec3 =>
  [Math.cos(dec * rad) * Math.cos(ra * rad), Math.cos(dec * rad) * Math.sin(ra * rad), Math.sin(dec * rad)];

/** Moves a direction along the ecliptic: the Earth's own motion shifts every radiant by about a degree a night. */
function alongEcliptic([x, y, z]: Vec3, degrees: number): Vec3 {
  const [sinE, cosE] = [Math.sin(OBLIQUITY * rad), Math.cos(OBLIQUITY * rad)];
  const [ex, ey, ez] = [x, y * cosE + z * sinE, z * cosE - y * sinE];
  const [sin, cos] = [Math.sin(degrees * rad), Math.cos(degrees * rad)];
  const [rx, ry] = [ex * cos - ey * sin, ex * sin + ey * cos];
  return [rx, ry * cosE - ez * sinE, ry * sinE + ez * cosE];
}

/** Days from `date` to the nearest such day, of this year or one beside it. */
function daysUntil(date: Date, month: number, day: number): number {
  const year = date.getUTCFullYear();
  const days = [year - 1, year, year + 1].map(y => (Date.UTC(y, month - 1, day) - date.getTime()) / DAY_MS);
  return days.reduce((nearest, next) => (Math.abs(next) < Math.abs(nearest) ? next : nearest));
}

/** Unit vector to a shower's radiant, J2000. */
export function radiantOn(shower: MeteorShower, date: Date): Vec3 {
  const nights = shower.nightly.map(([month, day, ra, dec]) => ({ inDays: daysUntil(date, month, day), direction: toVector(ra, dec) }));
  const sun = Astronomy.SunPosition(date).elon - sincePrecession(date);
  const peak = { inDays: (turn(shower.peakSunLongitude - sun + 180) - 180) / SUN_PER_DAY, direction: toVector(...shower.radiant) };
  const isPeakListed = nights.some(({ inDays }) => inDays <= peak.inDays) && nights.some(({ inDays }) => inDays >= peak.inDays);
  if (!isPeakListed) nights.push(peak);
  nights.sort((a, b) => a.inDays - b.inDays);
  const after = nights.find(({ inDays }) => inDays > 0);
  const before = nights.findLast(({ inDays }) => inDays <= 0);
  if (before && after) {
    const share = before.inDays / (before.inDays - after.inDays);
    const between = before.direction.map((value, k) => value * (1 - share) + after.direction[k] * share) as Vec3;
    const length = Math.hypot(...between);
    return between.map(value => value / length) as Vec3;
  }
  const nearest = (before ?? after)!; // the peak at least is always there
  return alongEcliptic(nearest.direction, -nearest.inDays * SUN_PER_DAY);
}

const FAR_AWAY_KM = 1e12;

/** Where an observer sees a shower's radiant. */
export function radiantFrom(shower: MeteorShower, { lat, lon }: ObserverLocation, date: Date): LookAngles {
  const direction = j2000ToEci(radiantOn(shower, date), date);
  return lookAnglesFrom(lat, lon, direction.map(x => x * FAR_AWAY_KM) as Vec3, date);
}

// ─── What to expect ──────────────────────────────────────────

export interface ShowerNight extends LookAngles {
  /** When the radiant is highest in a dark sky, within half a day of the peak. */
  at: Date;
  /** Under a perfectly dark sky; null where the shower changes from year to year. */
  hourlyRate: number | null;
  /** Share of the Moon that is lit, 0-1. */
  moonlit: number;
  isMoonUp: boolean;
}

const HALF_DAY_MS = DAY_MS / 2;
const STEP_MS = 10 * 60 * 1000;
const LOWEST_USEFUL = 5; // degrees
const DARK_SUN = -12; // in brighter twilight only the brightest meteors show

/** The best time on the night of a peak, or null if the radiant never rises there in the dark. */
export function bestNight(shower: MeteorShower, observer: ObserverLocation, peak: Date): ShowerNight | null {
  let best: ({ at: Date } & LookAngles) | null = null;
  for (let ms = peak.getTime() - HALF_DAY_MS; ms <= peak.getTime() + HALF_DAY_MS; ms += STEP_MS) {
    const at = new Date(ms);
    if (lookAnglesFrom(observer.lat, observer.lon, sunPosition(at), at).elevation > DARK_SUN) continue;
    const angles = radiantFrom(shower, observer, at);
    if (angles.elevation > (best?.elevation ?? LOWEST_USEFUL)) best = { at, ...angles };
  }
  if (!best) return null;
  return {
    ...best,
    // The standard formula: a low radiant spreads the same meteors over more sky
    hourlyRate: shower.hourlyRate && Math.round(shower.hourlyRate * Math.sin(best.elevation * rad)),
    moonlit: Astronomy.Illumination(Astronomy.Body.Moon, best.at).phase_fraction,
    isMoonUp: lookAnglesFrom(observer.lat, observer.lon, moonPosition(best.at), best.at).elevation > 0,
  };
}
