/**
 * cities.ts
 *
 * Finds a city by name, so nobody has to know their coordinates. The list
 * (GeoNames, from scripts/build-cities.mjs) is only downloaded once someone
 * starts to type.
 */

export interface City {
  name: string;
  /** "Maharashtra, India": the region only where the name alone is ambiguous. */
  place: string;
  lat: number;
  lon: number;
}

type CityRow = [name: string, country: string, lat: number, lon: number, region?: string];

interface CityFile {
  cities: CityRow[]; // the biggest first
  aliases: [alias: string, cityIndex: number][];
}

const CITY_FILE_URL = '/data/cities.json';

/** Lower case, without accents: "São Paulo" is also found as "sao paulo". */
const simplify = (text: string): string =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export class CityIndex {
  private names: { text: string; row: CityRow }[];
  private countries = new Intl.DisplayNames(['en'], { type: 'region' });

  constructor({ cities, aliases }: CityFile) {
    const alternatives = aliases.map(([alias, index]) => ({ text: simplify(alias), row: cities[index] }));
    this.names = [...alternatives, ...cities.map(row => ({ text: simplify(row[0]), row }))];
  }

  /** The biggest cities whose name starts with the query, then those with a later word that does. */
  search(query: string, limit: number): City[] {
    const text = simplify(query);
    if (!text) return [];
    const matches = [
      ...this.names.filter(name => name.text === text),
      ...this.names.filter(name => name.text.startsWith(text)),
      ...this.names.filter(name => name.text.includes(` ${text}`)),
    ].map(name => name.row);
    return [...new Set(matches)].slice(0, limit).map(row => this.toCity(row));
  }

  private toCity([name, country, lat, lon, region]: CityRow): City {
    const countryName = this.countries.of(country) ?? country;
    return { name, place: region ? `${region}, ${countryName}` : countryName, lat, lon };
  }
}

let loading: Promise<CityIndex | null> | null = null;

/** Null if the list cannot be downloaded; the next call tries again. */
export function loadCityIndex(): Promise<CityIndex | null> {
  loading ??= fetch(CITY_FILE_URL)
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((file: CityFile) => new CityIndex(file))
    .catch(err => {
      console.warn('[SKYPORT] City list not available:', err);
      loading = null;
      return null;
    });
  return loading;
}
