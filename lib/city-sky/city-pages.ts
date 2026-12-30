/** The cities with a page of their own, from the list of cities. Only while the site is built: it reads files. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NamedStar, Place } from '../tonight/evening';
import { kmApart, REGIONS, slugOf } from './big-cities';
import type { OrbitLines } from './shapes';
import type { CityClock } from './words';

export interface CityPage extends Place, CityClock {
  slug: string;
  name: string;
  country: string;
  region: string;
}

const readData = (file: string) => JSON.parse(readFileSync(join(process.cwd(), 'public/data', file), 'utf8'));

type CityRow = [name: string, country: string, lat: number, lon: number, zone: number];

/** What people call it, where the list of cities is more exact. */
const EVERYDAY_NAMES: Record<string, string> = { 'New York City': 'New York' };

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

/** Do people in a country write "7:42 PM", or "19:42"? */
function writesTwelveHours(countryCode: string): boolean {
  const { language } = new Intl.Locale(`und-${countryCode}`).maximize();
  return new Intl.DateTimeFormat(`${language}-${countryCode}`, { hour: 'numeric' }).resolvedOptions().hour12 === true;
}

function readCities(): CityPage[] {
  const { cities, zones }: { cities: CityRow[]; zones: string[] } = readData('cities.json');
  return REGIONS.flatMap(region => region.cities.flatMap(([countryCode, names]) => names.map(listed => {
    const row = cities.find(([name, code]) => name === listed && code === countryCode); // the biggest come first
    if (!row) throw new Error(`${listed} (${countryCode}) is not in public/data/cities.json`);
    const name = EVERYDAY_NAMES[listed] ?? listed;
    return {
      slug: slugOf(name), name, country: countryNames.of(countryCode)!, region: region.name,
      lat: row[2], lon: row[3], zone: zones[row[4]], isTwelveHours: writesTwelveHours(countryCode),
    };
  })));
}

export const CITY_PAGES: CityPage[] = readCities();

export function cityPage(slug: string): CityPage {
  const city = CITY_PAGES.find(page => page.slug === slug);
  if (!city) throw new Error(`There is no page for ${slug}`);
  return city;
}

/** "Hong Kong" and "Singapore" are countries of their own in the list. */
export const fullName = ({ name, country }: CityPage): string => (country.startsWith(name) ? name : `${name}, ${country}`);

export const neighbours = (city: CityPage, count: number): CityPage[] =>
  CITY_PAGES.filter(other => other !== city).sort((a, b) => kmApart(city, a) - kmApart(city, b)).slice(0, count);

/** Taken from the catalogue by scripts/pick-stations.mjs. The deployment puts the newest ones there first. */
export const bundledOrbits = (): OrbitLines => readData('stations.json').orbits;

export const brightStars = (): NamedStar[] => readData('sky-figures.json').stars;
