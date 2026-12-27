/**
 * cards.ts
 *
 * Everything that a picture of tonight's sky can be about. Friends who live in
 * the same street have the same sky, so each of them is dealt another subject,
 * another hour and other facts. All of it is worked out for this very evening.
 */

import * as Astronomy from 'astronomy-engine';
import { dot, j2000ToEci } from '../frames';
import type { Dice } from '../dice';
import {
  bestPasses, darkHours, LocalSky, moonIn, planetsIn, starDirection,
  type BirthStar, type DarkHours, type Evening, type Figure, type Place, type SkyBody, type SkySpot,
} from './evening';
import type { SkyFigures } from './sky-things';
import { lightLeft } from './words';

/** Name, right ascension, declination, magnitude, light-years. */
export type StarDistance = [name: string, ra: number, dec: number, magnitude: number, lightYears: number];

export interface Card {
  id: string;
  /** On the button that chooses it. */
  label: string;
  evening: Evening;
  /** How often it is dealt first, compared with the others. */
  weight: number;
}

type Heights = [low: number, high: number];
const WELL_UP: Heights = [18, 72]; // degrees: neither behind houses nor straight up
/** So low that a picture can hold it together with the Earth below. */
const OVER_THE_EDGE: Heights = [15, 42];
const DAY_MS = 86_400_000;

const spotOfStar = (sky: LocalSky, ra: number, dec: number): SkySpot => sky.spotOf(j2000ToEci(starDirection(ra, dec), sky.at));

/** An hour at which it stands well, in the evening if possible. Null if it never does. */
function goodHour(place: Place, { evening, night }: DarkHours, dice: Dice, spotIn: (sky: LocalSky) => SkySpot, [low, high] = WELL_UP): LocalSky | null {
  for (const hours of [evening, night]) {
    const good = hours.filter((_, k) => k % 2 === 0).map(at => new LocalSky(place, at)).filter(sky => {
      const { elevation } = spotIn(sky);
      return elevation > low && elevation < high;
    });
    if (good.length > 0) return dice.pick(good);
  }
  return null;
}

// ─── Subjects ────────────────────────────────────────────────

const PASS_LABELS: Record<number, string> = { 25544: 'Space station', 48274: 'China’s station', 20580: 'Hubble' };

const passCards = (place: Place, now: Date): Card[] =>
  bestPasses(place, now).map(pass => ({
    id: `pass-${pass.craft.noradId}`, label: PASS_LABELS[pass.craft.noradId], evening: pass,
    weight: (pass.craft.noradId === 25544 ? 5 : 2.5) * (pass.first.at.getTime() - now.getTime() < DAY_MS ? 1 : 0.2),
  }));

const FAINTEST_PLANET = 1.6;

function planetCards(place: Place, hours: DarkHours, dice: Dice): Card[] {
  const planetIn = (sky: LocalSky, name: string) => planetsIn(sky).find(planet => planet.name === name)!;
  return ['Venus', 'Jupiter', 'Mars', 'Saturn', 'Mercury'].flatMap(name => {
    const sky = goodHour(place, hours, dice, at => planetIn(at, name));
    const body = sky && planetIn(sky, name);
    return body && body.magnitude < FAINTEST_PLANET ? [{ id: name, label: name, evening: { kind: 'sight', at: sky.at, body }, weight: 1.5 } satisfies Card] : [];
  });
}

const THINNEST_MOON = 0.04; // lit share

function moonCards(place: Place, hours: DarkHours, dice: Dice): Card[] {
  const sky = goodHour(place, hours, dice, moonIn);
  if (!sky || Astronomy.Illumination(Astronomy.Body.Moon, sky.at).phase_fraction < THINNEST_MOON) return [];
  return [{ id: 'moon', label: 'Moon', evening: { kind: 'moon', at: sky.at, body: moonIn(sky) }, weight: 2 }];
}

const FIGURE_CARDS = 3;
const LOWEST_CORNER = 0; // degrees
const WIDEST_FIGURE = 48; // degrees from end to end: Eridanus and Hydra are too long for a picture

const cosBetween = ([a1, d1]: number[], [a2, d2]: number[]): number => dot(starDirection(a1, d1), starDirection(a2, d2));
const isTooWide = (corners: number[][]): boolean => corners.some((a, k) => corners.slice(k + 1).some(b => cosBetween(a, b) < Math.cos((WIDEST_FIGURE * Math.PI) / 180)));

/** Names as an astronomer writes them, without their accents: "Boötes" and "Bootes" are the same. */
const plain = (name: string) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '');

function figureCards(place: Place, hours: DarkHours, { figures, stars }: SkyFigures, dice: Dice): Card[] {
  const cards = figures.filter(([, rank]) => rank === 1).flatMap(([name, , [ra, dec], lines]) => {
    const corners = lines.flatMap(line => Array.from({ length: line.length / 2 }, (_, k) => [line[2 * k], line[2 * k + 1]]));
    if (isTooWide(corners)) return [];
    const sky = goodHour(place, hours, dice, at => spotOfStar(at, ra, dec), OVER_THE_EDGE);
    if (!sky || corners.some(([a, d]) => spotOfStar(sky, a, d).elevation < LOWEST_CORNER)) return [];
    const star = stars.find(([, a, d]) => plain(Astronomy.Constellation(a / 15, d).name) === plain(name))?.[0] ?? null;
    const heightAt = (at: Date) => spotOfStar(new LocalSky(place, at), ra, dec).elevation;
    const highest = hours.night.reduce((best, at) => (heightAt(at) > heightAt(best) ? at : best));
    const highestAt = highest === hours.night[0] || highest === hours.night.at(-1) ? null : highest;
    const evening: Figure = { kind: 'figure', at: sky.at, name, spot: spotOfStar(sky, ra, dec), lines, star, highestAt };
    return [{ id: name, label: name, evening, weight: star ? 1 : 0.5 }];
  });
  return dice.some(cards, FIGURE_CARDS);
}

/** All that can be had at once. At least one, wherever and whenever. */
export function dealCards(place: Place, now: Date, figures: SkyFigures, dice: Dice): Card[] {
  const hours = darkHours(place, now);
  const cards = [
    ...passCards(place, now), ...planetCards(place, hours, dice), ...moonCards(place, hours, dice),
    ...figureCards(place, hours, figures, dice),
  ];
  if (hours.night.length > 0 && cards.length > 0) return cards;
  return [...cards, { id: 'white-night', label: 'The night', evening: { kind: 'white-night', ...hours.deepest }, weight: 3 }];
}

/** Which one somebody sees first. */
export function firstCard<T extends { weight: number }>(cards: T[], dice: Dice): T {
  let left = dice.roll() * cards.reduce((sum, { weight }) => sum + weight, 0);
  return cards.find(({ weight }) => (left -= weight) < 0) ?? cards.at(-1)!;
}

// ─── The birthday star ───────────────────────────────────────

export const EARLIEST_BIRTH = 1907; // no star of the list is farther away
/** The light of the nearest naked-eye star has been under way for four years. */
export const latestBirth = (now: Date): number => now.getUTCFullYear() - 5;

/**
 * The star whose light set out when somebody was born, or else in one of their
 * first years. Only stars that stand well in this place's sky tonight count.
 */
export function findBirthStar(place: Place, now: Date, distances: StarDistance[], birthYear: number, dice: Dice): BirthStar | null {
  const nextNight = new Date(now.getTime() + DAY_MS / 2); // in the small hours, little is left of this one
  return birthStarIn(darkHours(place, now), place, now, distances, birthYear, dice) ?? birthStarIn(darkHours(place, nextNight), place, now, distances, birthYear, dice);
}

function birthStarIn(hours: DarkHours, place: Place, now: Date, distances: StarDistance[], birthYear: number, dice: Dice): BirthStar | null {
  let best: { star: BirthStar; cost: number } | null = null;
  for (const [name, ra, dec, magnitude, lightYears] of distances) {
    const leftIn = lightLeft(lightYears, now);
    const age = leftIn - birthYear;
    if (age < 0) continue;
    const cost = age + magnitude / 6; // the right year first, then the brighter one
    if (best && cost >= best.cost) continue;
    const spotIn = (at: LocalSky) => spotOfStar(at, ra, dec);
    const sky = goodHour(place, hours, dice, spotIn, OVER_THE_EDGE) ?? goodHour(place, hours, dice, spotIn);
    if (!sky) continue;
    const body: SkyBody = { name, magnitude, ...spotOfStar(sky, ra, dec) };
    best = { star: { kind: 'birth-star', at: sky.at, body, place: [ra, dec], lightYears, birthYear, leftIn }, cost };
  }
  return best?.star ?? null;
}
