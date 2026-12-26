import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Satellite, SatelliteCategory } from '@/lib/satellite-data';
import { noradIdOf } from '@/lib/norad-id.mjs';
import { registerTLE } from '@/lib/satellite-engine';
import { SATELLITE_REGISTRY } from '@/lib/satellite-registry';
import { getSpacecraftModel } from '@/lib/spacecraft-models';

type CatalogRow = [name: string, category: SatelliteCategory, line1: string, line2: string];
const catalog: CatalogRow[] = JSON.parse(readFileSync('public/data/catalog.json', 'utf8')).sats;

const LEO_KM = 550;
const GEO_KM = 35786;

function satellite(overrides: Partial<Satellite>): Satellite {
  return { id: 'test', noradId: 0, name: 'TEST', category: 'OTHER', altitude: LEO_KM, ...overrides } as Satellite;
}

function fromCatalog(name: string, altitude = LEO_KM): Satellite {
  const row = catalog.find(([rowName]) => rowName.startsWith(name));
  if (!row) throw new Error(`${name} is not in the catalogue`);
  const noradId = noradIdOf(row[2]);
  registerTLE(noradId, row[2], row[3]);
  return satellite({ name: row[0], category: row[1], noradId, altitude });
}

const fileExists = (file: string) => existsSync(`public/models/${file}.glb`);

describe('getSpacecraftModel', () => {
  it('has a light and a detailed file for every spacecraft on the globe', () => {
    const spacecraft = SATELLITE_REGISTRY.filter(entry => entry.special !== 'MOON');
    for (const entry of spacecraft) {
      const model = getSpacecraftModel(satellite({ registryId: entry.id }));
      expect(model.isOnGlobe, entry.id).toBe(true);
      expect(fileExists(model.file), entry.id).toBe(true);
      expect(fileExists(`${model.file}-lite`), entry.id).toBe(true);
    }
  });

  it('has a file for every satellite in the catalogue, at any altitude', () => {
    const files = new Set(catalog.flatMap(([name, category]) =>
      [LEO_KM, GEO_KM].map(altitude => getSpacecraftModel(satellite({ name, category, altitude })).file)));
    expect([...files].filter(file => !fileExists(file))).toEqual([]);
  });

  it('knows satellites by name', () => {
    expect(getSpacecraftModel(fromCatalog('AQUA'))).toMatchObject({ file: 'aqua', match: 'exact' });
    expect(getSpacecraftModel(fromCatalog('NOAA 20'))).toMatchObject({ file: 'jpss', match: 'sister' });
    expect(getSpacecraftModel(fromCatalog('NAVSTAR'))).toMatchObject({ file: 'navigation', match: 'typical' });
  });

  it('tells the Starlink generations apart by launch year', () => {
    expect(getSpacecraftModel(fromCatalog('STARLINK-3005')).file).toBe('starlink-v1');
    expect(getSpacecraftModel(fromCatalog('STARLINK-30053')).file).toBe('starlink');
  });

  it('says so when a model is only typical', () => {
    expect(getSpacecraftModel(fromCatalog('SOYUZ-MS'))).toMatchObject({ file: 'orion', match: 'typical' });
    expect(getSpacecraftModel(satellite({ category: 'COMMS', altitude: GEO_KM }))).toMatchObject({ file: 'geocomms', match: 'typical' });
    expect(getSpacecraftModel(satellite({ category: 'COMMS' }))).toMatchObject({ file: 'smallcomms', match: 'typical' });
  });
});
