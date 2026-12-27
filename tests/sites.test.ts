import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { daylightAt, isDaylight, sunAt } from '@/lib/sites/daylight';
import { describeSize, rocketRows } from '@/lib/sites/describe';
import { getSite, placeOf, PLACES, SITES } from '@/lib/sites/places';
import { ENGINES } from '@/lib/sites/rocket-engines';
import { hasRocketModel, ROCKET_SHAPES, rocketHeight, SHUTTLE } from '@/lib/sites/rocket-shapes';
import type { PlaceDetails, Rocket } from '@/lib/sites/site-data';
import { GRID, SIDE, Terrain } from '@/lib/sites/terrain';

const DATA = resolve(__dirname, '../public/data/sites');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(resolve(DATA, file), 'utf8'));
const rockets = readJson<Rocket[]>('rockets.json');
const rocketById = new Map(rockets.map(rocket => [rocket.id, rocket]));
const placeDetails = (id: string) => readJson<PlaceDetails>(`${id}.json`);
const terrainOf = (id: string) => new Terrain(placeDetails(id).ground, gunzipSync(new Uint8Array(readFileSync(resolve(DATA, `${id}.heights`)))));

/** Kilometres between two points on the ground. */
function kilometres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const [p, q, d] = [a.lat, b.lat, a.lon - b.lon].map(degrees => (degrees * Math.PI) / 180);
  return 6371 * Math.acos(Math.min(1, Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(d)));
}

describe('rocket models', () => {
  const shapes = Object.entries(ROCKET_SHAPES);

  it.each(shapes)('%s is as tall as its maker says', (id, shape) => {
    const published = rocketById.get(id)?.dims.heightM;
    expect(published, `${id} has no published height`).toBeTruthy();
    expect(Math.abs(shape.height - published!)).toBeLessThan(0.05);
  });

  it.each(shapes)('%s: its parts fit into that height', (_, { height, nozzle, sections, nose }) => {
    const fixed = sections.reduce((sum, [length]) => sum + (length === 'rest' ? 0 : length), nozzle + nose.length);
    const hasRest = sections.some(([length]) => length === 'rest');
    if (hasRest) expect(fixed).toBeLessThan(height);
    else expect(Math.abs(fixed - height)).toBeLessThan(0.6);
  });

  it.each(shapes)('%s is as wide as published', (id, { sections, nose }) => {
    const { coreDiameterM, fairingDiameterM } = (rocketById.get(id)!.dims as Record<string, number | null>);
    const widths = sections.flatMap(([, diameter, , top = diameter]) => [diameter, top]);
    if (coreDiameterM) expect(Math.min(...widths.map(width => Math.abs(width - coreDiameterM)))).toBeLessThan(0.11);
    if (fairingDiameterM) expect(Math.abs(nose.diameter - fairingDiameterM)).toBeLessThan(0.11);
  });

  const boosted = shapes.filter(([, { boosters }]) => boosters);
  /** Published is the length of the motor alone, without skirt and nose. */
  const MOTOR_ONLY = ['ariane-6'];

  it.each(boosted)('%s has boosters of the published size', (id, { boosters }) => {
    const { boosterCount, boosterLengthM, boosterDiameterM } = (rocketById.get(id)!.dims as Record<string, number | null>);
    if (boosterCount) expect(boosters!.count).toBe(boosterCount);
    if (boosterDiameterM) expect(Math.abs(boosters!.diameter - boosterDiameterM)).toBeLessThan(0.06);
    if (boosterLengthM && MOTOR_ONLY.includes(id)) expect(boosters!.length).toBeGreaterThan(boosterLengthM);
    else if (boosterLengthM) expect(Math.abs(boosters!.length - boosterLengthM)).toBeLessThan(0.1);
  });

  /** The Moon rocket's outer engines really do stand out from its body, under their own fairings. */
  const WIDER_THAN_THEIR_STAGE = ['saturn-v'];
  const stages = shapes.flatMap(([id, { engines, sections, boosters }]) => [
    { stage: id, engines, radius: sections[0][1] / 2 },
    ...(boosters ? [{ stage: `${id} booster`, engines: boosters.engines, radius: (boosters.skirt ?? boosters.diameter) / 2 }] : []),
  ]).filter(({ stage }) => !WIDER_THAN_THEIR_STAGE.includes(stage));

  it.each(stages)('$stage: its engines fit under it without touching', ({ engines, radius: stageRadius }) => {
    for (const { engine, count, radius = 0 } of engines) {
      const { exit, chambers } = ENGINES[engine];
      expect(radius + (chambers?.radius ?? 0) + exit / 2).toBeLessThan(stageRadius * 1.15);
      if (count > 1 && !chambers) expect(2 * radius * Math.sin(Math.PI / count)).toBeGreaterThan(exit * 0.98);
    }
  });

  it('knows the Space Shuttle too, and nothing it has no height for', () => {
    expect(rocketHeight('space-shuttle')).toBe(SHUTTLE.height);
    for (const { id, dims } of rockets) if (!dims.heightM) expect(hasRocketModel(id), id).toBe(false);
  });
});

describe('places on Earth', () => {
  it('has every site once, in a place that has its ground', () => {
    expect(new Set(SITES.map(({ id }) => id)).size).toBe(SITES.length);
    for (const { id } of PLACES) {
      expect(existsSync(resolve(DATA, `${id}.json`)), id).toBe(true);
      expect(existsSync(resolve(DATA, `${id}.heights`)), id).toBe(true);
    }
  });

  // Coordinates from the operators' own pages, not from our data
  it.each([
    ['ksc-lc-39a', 28.6084, -80.6043],
    ['fast', 25.6529, 106.8566],
    ['arecibo', 18.3442, -66.7528],
    ['green-bank-telescope', 38.4331, -79.8398],
    ['paranal', -24.6272, -70.4042],
  ])('%s stands where it should', (id, lat, lon) => {
    const site = getSite(id);
    expect(site, id).toBeDefined();
    expect(kilometres(site!, { lat, lon })).toBeLessThan(1.5);
    expect(placeOf(id)).toBeDefined();
  });

  it('points only to photos and rockets that exist', () => {
    const photos = new Set(readdirSync(resolve(__dirname, '../public/textures/sites')));
    for (const { id } of PLACES) {
      const { ground, sites } = placeDetails(id);
      for (const { photo } of [ground.far, ...ground.near]) {
        if (!photo) continue;
        expect(photos.has(photo.file.split('/').pop()!), `${id}: ${photo.file}`).toBe(true);
        expect(photo.credit, id).not.toBe('');
      }
      for (const rocket of sites.flatMap(site => (site as { rockets?: string[] }).rockets ?? [])) expect(rocketById.has(rocket), rocket).toBe(true);
    }
  });
});

describe('the ground', () => {
  it('reads heights as steps of a decimetre, and mixes them between grid points', () => {
    const steps = new Int16Array(SIDE * SIDE);
    steps[0] = 100; // 10 m everywhere, except that the second column is 4 m higher
    steps[1] = 40;
    steps[2] = -40;
    const size = GRID * 10;
    const photo = { file: 'x', credit: 'x' };
    const ground = new Terrain({ base: 0, far: { east: 0, north: 0, size, photo }, near: [] }, new Uint8Array(steps.buffer));
    expect(ground.heightAt(-size / 2, size / 2)).toBeCloseTo(10);
    expect(ground.heightAt(-size / 2 + 5, size / 2)).toBeCloseTo(12, 1);
    expect(ground.heightAt(0, 0)).toBeCloseTo(10);
    expect(ground.heightAt(99999, 99999)).toBeCloseTo(10); // off the edge: the last height
  });

  it('has Paranal on its mountain and Kennedy on flat land', () => {
    const range = (id: string) => {
      const { far } = terrainOf(id);
      return far.reduce((high, h) => Math.max(high, h), -Infinity) - far.reduce((low, h) => Math.min(low, h), Infinity);
    };
    expect(range(placeOf('paranal')!.id)).toBeGreaterThan(300);
    expect(range(placeOf('ksc-lc-39a')!.id)).toBeLessThan(80);
  });
});

describe('light at a site', () => {
  it('has the Sun in the south at noon in Florida and in the north in Chile', () => {
    expect(Math.abs(sunAt(new Date('2026-12-26T17:22:00Z'), 28.6, -80.6).azimuth - 180)).toBeLessThan(5);
    const { azimuth } = sunAt(new Date('2026-06-21T16:42:00Z'), -24.6, -70.4);
    expect(Math.min(azimuth, 360 - azimuth)).toBeLessThan(5);
  });

  it('finds a morning with a low Sun for a site where it is night', () => {
    const night = new Date('2026-12-26T05:00:00Z');
    expect(isDaylight(night, 28.6, -80.6)).toBe(false);
    const { date, isToday } = daylightAt(night, 28.6, -80.6);
    const { azimuth, altitude } = sunAt(date, 28.6, -80.6);
    expect(isToday).toBe(true);
    expect(altitude).toBeGreaterThan(15);
    expect(azimuth).toBeLessThan(180);
  });

  it('borrows the light of midsummer in the polar night', () => {
    const { date, isToday } = daylightAt(new Date('2026-12-26T12:00:00Z'), 78.2, 15.4); // Svalbard
    expect(isToday).toBe(false);
    expect(isDaylight(date, 78.2, 15.4)).toBe(true);
  });
});

describe('fact sheets', () => {
  it('names the sizes that matter first, and only published ones', () => {
    expect(describeSize({ dims: { overallHeightM: 73, dishDiameterM: 70, widthM: null } })).toBe('dish 70 m, height 73 m');
    expect(describeSize({ dims: { maxBaselineM: 16000, secondaryMirrorM: 0.75 } })).toBe('second mirror 75 cm, farthest apart 16 km');
    expect(describeSize({ dims: {} })).toBe('');
  });

  it('leaves out rows of a rocket that nobody has published', () => {
    const rows = rocketRows({ ...rocketById.get('falcon-9')!, payloadLeoKg: null, massAtLiftoffT: 549 });
    expect(rows.map(([label]) => label)).not.toContain('Can carry to low orbit');
    expect(rows).toContainEqual(['Weight at launch', '549 tonnes']);
  });
});
