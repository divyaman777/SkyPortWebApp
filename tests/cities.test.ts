import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityIndex } from '@/lib/cities';
import { isValidLocation } from '@/lib/observer-location';

const file = JSON.parse(readFileSync(new URL('../public/data/cities.json', import.meta.url), 'utf8'));
const index = new CityIndex(file);
const first = (query: string) => index.search(query, 6)[0];

describe('finding a city', () => {
  it('puts the biggest match first and says which country it is in', () => {
    expect(first('mumb')).toMatchObject({ name: 'Mumbai', place: 'India' });
    expect(first('Mumbai').lat).toBeCloseTo(19.07, 1);
    expect(first('Mumbai').lon).toBeCloseTo(72.88, 1);
    expect(first('london')).toMatchObject({ name: 'London', place: 'United Kingdom' });
  });

  it('knows other names, accents and later words', () => {
    expect(first('bangalore').name).toBe('Bengaluru');
    expect(first('BOMBAY').name).toBe('Mumbai');
    expect(first('sao paulo').name).toBe('São Paulo');
    expect(first('cologne').name).toBe('Köln');
    expect(index.search('delhi', 6).map(city => city.name)).toContain('New Delhi');
  });

  it('tells namesakes in one country apart', () => {
    const places = index.search('springfield', 6).map(city => city.place);
    expect(places.length).toBeGreaterThan(1);
    expect(new Set(places).size).toBe(places.length);
  });

  it('finds nothing for nonsense, and never lists a city twice', () => {
    expect(index.search('', 6)).toEqual([]);
    expect(index.search('   ', 6)).toEqual([]);
    expect(index.search('qqqqzz', 6)).toEqual([]);
    const names = index.search('new york', 6).map(city => city.name + city.place);
    expect(new Set(names).size).toBe(names.length);
  });

  it('has a real position for every city', () => {
    for (const [name, , lat, lon] of file.cities) {
      if (!isValidLocation(lat, lon)) expect.fail(`${name} is at ${lat}, ${lon}`);
    }
    expect(file.cities.length).toBeGreaterThan(10000);
  });
});
