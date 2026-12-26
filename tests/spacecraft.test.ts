import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3 } from '@/lib/frames';
import { BODIES, getBody, LANDED, landedOn, orbitersOf, radiusKm, unplacedOn } from '@/lib/solar/bodies';
import type { CraftDetails } from '@/lib/solar/craft-details';
import { distanceKm, offsetFromHost, positionOf, setSolarData, terrestrialDays } from '@/lib/solar/ephemeris';
import { surfacePosition } from '@/lib/solar/orientation';
import orbiters from './fixtures/orbiters-horizons.json';

const PUBLIC = resolve(__dirname, '../public');
const readJson = (file: string) => JSON.parse(readFileSync(resolve(PUBLIC, 'data/solar', file), 'utf8'));
const details: Record<string, CraftDetails> = readJson('craft-details.json');
const CRAFT = BODIES.filter(({ kind }) => kind === 'craft');

beforeAll(() => setSolarData({
  moons: readJson('moons.json').orbits,
  tracks: { ...readJson('past-tracks.json').tracks, ...readJson('tracks.json').tracks },
  orbiters: readJson('orbiters.json').orbiters,
}));

describe('orbits around the Moon and Mars', () => {
  it.each(orbiters.samples)('puts $id where JPL Horizons has it', ({ id, days, r }) => {
    const offset = offsetFromHost(id, days)!;
    const DEGREES = 180 / Math.PI;
    expect((distanceKm(offset, r as Vec3) / Math.hypot(...r)) * DEGREES).toBeLessThan(2.5);
  });
});

describe('spacecraft beyond Earth', () => {
  it('has the best known ones', () => {
    for (const id of ['voyager-1', 'voyager-2', 'pioneer-10', 'pioneer-11', 'new-horizons', 'james-webb', 'parker', 'juno', 'lro', 'maven', 'cassini', 'galileo', 'magellan', 'akatsuki', 'mangalyaan']) {
      expect(getBody(id)?.kind, id).toBe('craft');
    }
  });

  it('can be seen on the day that is offered for a mission that is over', () => {
    for (const { id, seenOn } of CRAFT.filter(craft => craft.seenOn)) {
      expect(positionOf(id, terrestrialDays(new Date(`${seenOn}T12:00:00Z`))), `${id} on ${seenOn}`).not.toBeNull();
    }
  });

  it('says why a craft has no place on the map', () => {
    const why = (id: string) => getBody(id)!.untracked;
    expect(why('magellan')).toBe('gone');
    expect(why('tianwen-2')).toBe('unpublished');
    expect(why('mars-observer')).toBe('lost');
    expect(why('pioneer-6')).toBe('silent');
    expect(why('voyager-1')).toBeUndefined();
    for (const { id, untracked } of CRAFT) if (untracked === 'unpublished') expect(details[id].isWorking, id).toBe(true);
  });

  it('has a file for every 3D model', () => {
    for (const { id, model } of CRAFT) {
      if (model) expect(existsSync(resolve(PUBLIC, `models/${model.file}.glb`)), id).toBe(true);
    }
  });

  it('is described, with a source, wherever nothing is written in the list of worlds itself', () => {
    for (const { id, about } of CRAFT.filter(craft => !craft.about)) {
      expect(about).toBe('');
      expect(details[id]?.about.length, id).toBeGreaterThan(20);
      expect(details[id].sources.length, id).toBeGreaterThan(0);
    }
  });
});

describe('craft on the ground of other worlds', () => {
  it('has the rovers and the crews’ landers', () => {
    const names = [...landedOn('moon'), ...landedOn('mars')].map(({ id }) => id);
    expect(names).toEqual(expect.arrayContaining([
      'apollo-11-lm', 'apollo-17-lm', 'lunokhod-1', 'lunokhod-2', 'yutu', 'yutu-2', 'pragyan-chandrayaan-3', 'sojourner', 'spirit', 'opportunity', 'curiosity', 'perseverance', 'zhurong',
    ]));
  });

  it('stands on the surface: as far from the middle as the world is wide', () => {
    const days = terrestrialDays(new Date('2026-12-26T00:00:00Z'));
    for (const craft of LANDED) {
      const world = getBody(craft.parent!)!;
      const center = positionOf(world.id, days);
      if (!center) continue;
      const [a, b = a, c = a] = world.facts.radiiKm ?? [radiusKm(world)!];
      const height = distanceKm(surfacePosition(craft, days)!, center);
      expect(height, craft.id).toBeGreaterThan(Math.min(a, b, c) * 0.999);
      expect(height, craft.id).toBeLessThan(Math.max(a, b, c) * 1.001);
    }
  });

  it('tells apart what is still there, and names what nobody has found', () => {
    expect(details['cassini-crash-site'].stillThere).toBe(false);
    expect(details['huygens'].stillThere).toBe(true);
    expect(unplacedOn('moon')).toContain('Luna 10');
    expect(landedOn('moon').map(({ name }) => name)).not.toContain('Luna 10');
  });

  it('gives a source for every one', () => {
    for (const { id } of LANDED) expect(details[id]?.sources.length, id).toBeGreaterThan(0);
  });

  it('never uses one id twice', () => {
    const ids = [...BODIES, ...LANDED].map(({ id }) => id);
    expect(ids.filter((id, k) => ids.indexOf(id) !== k)).toEqual([]);
  });

  it('counts orbiters where they are', () => {
    expect(orbitersOf('mars').map(({ id }) => id)).toEqual(expect.arrayContaining(['maven', 'mars-reconnaissance-orbiter', 'hope']));
  });
});
