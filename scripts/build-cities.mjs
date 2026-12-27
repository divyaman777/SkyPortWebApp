#!/usr/bin/env node
/**
 * Builds the list behind "type your city" from GeoNames (CC BY 4.0, credited in
 * the app): places of 50,000 people or more, and every national or regional
 * capital. Biggest first, so that a search can list them as they come.
 *
 * Output: public/data/cities.json
 *   { source, zones: ["Asia/Kolkata", ...], cities: [[name, countryCode, lat, lon, zoneIndex, region?], ...], aliases: [[alias, cityIndex], ...] }
 *   `region` tells apart places of the same name in one country.
 *
 * Usage: node scripts/build-cities.mjs
 */

import { writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { inflateRawSync } from 'zlib';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'cities.json');
const GEONAMES = 'https://download.geonames.org/export/dump';
const MIN_POPULATION = 50000;
const CAPITAL_CODES = new Set(['PPLC', 'PPLA']);
const PART_OF_A_CITY = 'PPLX';

/** Names people still type, by the country and the name GeoNames uses. */
const ALIASES = {
  IN: {
    Bengaluru: ['Bangalore'], Mumbai: ['Bombay'], Chennai: ['Madras'], Gurugram: ['Gurgaon'],
    Thiruvananthapuram: ['Trivandrum'], Prayagraj: ['Allahabad'], Varanasi: ['Banaras', 'Benares'], Pune: ['Poona'],
    Mysuru: ['Mysore'], Mangaluru: ['Mangalore'], Kozhikode: ['Calicut'], Kochi: ['Cochin'],
    Puducherry: ['Pondicherry'], Visakhapatnam: ['Vizag'], Belagavi: ['Belgaum'], Hubballi: ['Hubli'], Panjim: ['Panaji'],
  },
  US: { 'New York City': ['New York', 'NYC'], Washington: ['Washington DC', 'Washington, D.C.'] },
  UA: { Kyiv: ['Kiev'] },
  VN: { 'Ho Chi Minh City': ['Saigon'] },
  CN: { Beijing: ['Peking'] },
  MM: { Yangon: ['Rangoon'] },
  DE: { Köln: ['Cologne'] },
  ES: { Sevilla: ['Seville'] },
  RU: { 'Saint Petersburg': ['St Petersburg'] },
  SA: { Makkah: ['Mecca'] },
};

async function download(file) {
  const res = await fetch(`${GEONAMES}/${file}`);
  if (!res.ok) throw new Error(`GeoNames returned ${res.status} for ${file}`);
  return Buffer.from(await res.arrayBuffer());
}

/** The first file in a zip archive. */
function unzipFirst(zip) {
  const NAME_LENGTH = 26, EXTRA_LENGTH = 28, HEADER_BYTES = 30;
  const start = HEADER_BYTES + zip.readUInt16LE(NAME_LENGTH) + zip.readUInt16LE(EXTRA_LENGTH);
  return inflateRawSync(zip.subarray(start));
}

const rowsOf = buffer => buffer.toString('utf8').split('\n').filter(Boolean).map(line => line.split('\t'));

async function main() {
  const [places, regions] = await Promise.all([
    download('cities15000.zip').then(unzipFirst).then(rowsOf),
    download('admin1CodesASCII.txt').then(rowsOf),
  ]);
  const regionNames = new Map(regions.map(([code, name]) => [code, name]));

  const selected = places
    .map(row => ({
      name: row[1], lat: Number(row[4]), lon: Number(row[5]), kind: row[7],
      country: row[8], region: regionNames.get(`${row[8]}.${row[10]}`), population: Number(row[14]), zone: row[17],
    }))
    .filter(place => place.kind !== PART_OF_A_CITY && (place.population >= MIN_POPULATION || CAPITAL_CODES.has(place.kind)))
    .sort((a, b) => b.population - a.population);

  const timesUsed = new Map();
  const nameKey = place => `${place.country}:${place.name}`;
  selected.forEach(place => timesUsed.set(nameKey(place), (timesUsed.get(nameKey(place)) ?? 0) + 1));

  const round = degrees => Number(degrees.toFixed(2)); // about 1 km
  const zones = [...new Set(selected.map(place => place.zone))].sort();
  const cities = selected.map(place => {
    const city = [place.name, place.country, round(place.lat), round(place.lon), zones.indexOf(place.zone)];
    return timesUsed.get(nameKey(place)) > 1 && place.region ? [...city, place.region] : city;
  });

  const aliases = Object.entries(ALIASES).flatMap(([country, names]) =>
    Object.entries(names).flatMap(([name, others]) => {
      const index = cities.findIndex(city => city[0] === name && city[1] === country);
      if (index < 0) throw new Error(`GeoNames no longer lists ${name}, ${country}: update ALIASES`);
      return others.map(alias => [alias, index]);
    }));

  writeFileSync(OUT_FILE, JSON.stringify({ source: 'GeoNames, CC BY 4.0', zones, cities, aliases }));
  console.log(`[CITIES] ${cities.length} cities, ${aliases.length} other names`);
}

main().catch(err => {
  console.error('[CITIES] Fatal error:', err.message);
  process.exit(1);
});
