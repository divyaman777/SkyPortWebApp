/** Passes over a city in words. */

import { clockTime } from '../clock-words';
import { directionWords } from '../sky-words';
import { ISS, type CityPass } from './shapes';

/** Times are told by the clocks of the city, in the way that people there write them. */
export interface CityClock { zone: string; isTwelveHours: boolean }

export const CRAFT_NAMES: Record<number, string> = { 25544: 'Space station (ISS)', 48274: 'China’s space station (Tiangong)', 20580: 'Hubble telescope' };

const LOW = 20; // degrees

export function heightWords(elevation: number): string {
  if (elevation >= 75) return 'almost straight up';
  if (elevation >= 55) return 'high up';
  if (elevation >= 35) return 'halfway up';
  if (elevation >= LOW) return 'a third of the way up';
  return 'low, just above the rooftops';
}

const [FAR_BRIGHTER, BRIGHTEST_STAR, BRIGHT_STARS] = [-2.5, -1.5, 0]; // magnitudes

export function brightnessWords(magnitude: number): string {
  if (magnitude < FAR_BRIGHTER) return 'Very bright, more than any star';
  if (magnitude < BRIGHTEST_STAR) return 'Brighter than any star';
  if (magnitude < BRIGHT_STARS) return 'As bright as the brightest stars';
  return 'As bright as an ordinary star';
}

export const minutesInView = ({ first, last }: CityPass): number => Math.max(1, Math.round((last.at.getTime() - first.at.getTime()) / 60_000));
export const minuteWords = (minutes: number): string => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;

/** The same letters from every browser and from the server: some put a narrow space before AM. */
export const timeWords = (at: Date, { zone, isTwelveHours }: CityClock): string => clockTime(at, zone, isTwelveHours).replace(/\u202f/g, ' ');

/** "Friday 1 January": by the clocks of the city, and true whenever it is read. */
export const plainDay = (date: Date, { zone }: Pick<CityClock, 'zone'>): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(date).replace(',', '');

/** Which passes are worth going outside for. */
export function worthOf({ highest, magnitude, craftId }: CityPass): 'great' | 'good' | 'low' {
  const isBright = craftId === ISS && (magnitude ?? 0) < BRIGHTEST_STAR;
  if (highest.elevation >= 50 && isBright) return 'great';
  return highest.elevation >= 25 ? 'good' : 'low';
}

/** "from west to south", or "in the east" for a short one. */
export function wayWords({ first, last }: CityPass): string {
  const [from, to] = [directionWords(first.azimuth), directionWords(last.azimuth)];
  return from === to ? `in the ${from}` : `from ${from} to ${to}`;
}

/** "Look north-west at 19:12. It climbs until it is high up in the north-east, and is gone in the east at 19:18." */
export function passSentence(pass: CityPass, clock: CityClock): string {
  const { first, highest, last, fades } = pass;
  const time = (at: Date) => timeWords(at, clock);
  const end = fades ? `fades away in the ${directionWords(last.azimuth)}` : `is gone in the ${directionWords(last.azimuth)}`;
  const isFalling = highest.at.getTime() - first.at.getTime() < 20_000;
  const isRising = last.at.getTime() - highest.at.getTime() < 20_000;
  if (isFalling) return `Look ${directionWords(first.azimuth)} at ${time(first.at)}. It appears ${heightWords(first.elevation)}, sinks from there and ${end} at ${time(last.at)}.`;
  const where = directionWords(highest.azimuth);
  const climb = highest.elevation < LOW ? 'It stays low, just above the rooftops' : `It climbs until it is ${heightWords(highest.elevation)}`;
  if (isRising) return `Look ${directionWords(first.azimuth)} at ${time(first.at)}. ${climb}, and ${end} at ${time(last.at)}.`;
  return `Look ${directionWords(first.azimuth)} at ${time(first.at)}. ${climb} in the ${where}, and ${end} at ${time(last.at)}.`;
}
