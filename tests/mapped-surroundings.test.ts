import { readFileSync } from 'fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { gunzipSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import { buildFixedAntenna } from '@/components/sites/models/antennas/fixed-antennas';
import { buildSurroundings } from '@/components/sites/models/surroundings';
import { CloseGround, roofAt, type CloseNotes } from '@/lib/sites/closeup';
import places from '@/lib/sites/places.json';
import type { PlaceDetails, SiteDetails } from '@/lib/sites/site-data';

const folder = 'public/data/sites';
const readJson = (file: string) => JSON.parse(readFileSync(`${folder}/${file}.json`, 'utf8'));
const groundOf = (siteId: string) => new CloseGround(siteId, readJson(`close/${siteId}`) as CloseNotes, gunzipSync(readFileSync(`${folder}/close/${siteId}.heights`)));
const details = places.map(({ id }) => readJson(id) as PlaceDetails & { closeups?: string[] });
const siteOf = (id: string): SiteDetails => details.flatMap(place => place.sites).find(site => site.id === id)!;
const boxOf = (object: THREE.Object3D) => new THREE.Box3().setFromObject(object);

/** Every pad outside the laser scans, with the ground around it. */
const mappedPads = details.flatMap(({ sites, closeups = [] }) => sites.filter(({ id, kind }) => kind === 'launch-pad' && closeups.includes(id)))
  .map(site => ({ site, ground: groundOf(site.id) }))
  .filter(({ ground }) => ground.notes.mapped);

describe('mapped ground around launch pads', () => {
  it('is known for many pads', () => expect(mappedPads.length).toBeGreaterThan(20));

  it('is level where the rocket stands, whatever the radar saw of its tower', () => {
    for (const { site, ground } of mappedPads) {
      const [east, north] = site.at;
      const heights = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].map(([e, n]) => ground.heightAt(east + e, north + n));
      expect(Math.max(...heights) - Math.min(...heights), site.id).toBeLessThan(0.5);
    }
  });

  it('has no building where the rocket stands', () => {
    for (const { site, ground } of mappedPads) {
      const [east, north] = site.at;
      expect(roofAt(ground, east, north) - ground.heightAt(east, north), site.id).toBeLessThan(0.5);
    }
  });

  it.each([['baikonur-1-5', 45], ['baikonur-31-6', 27], ['vostochny-1s', 32]])('digs the flame pit of %s %i m deep', (id, depth) => {
    const { site, ground } = mappedPads.find(pad => pad.site.id === id)!;
    const [east, north] = site.at;
    const deck = ground.heightAt(east, north);
    let deepest = 0;
    for (let e = -120; e <= 120; e += 4) for (let n = -120; n <= 120; n += 4) deepest = Math.max(deepest, deck - ground.heightAt(east + e, north + n));
    expect(deepest).toBeGreaterThan(depth * 0.85);
    expect(deepest).toBeLessThan(depth * 1.2);
  });

  it('has railways only where rockets come by rail', () => {
    for (const { site, ground } of mappedPads.filter(pad => pad.ground.notes.rails)) {
      expect(site.country, site.id).toMatch(/Russia|Kazakhstan/);
      expect(ground.notes.rails!.gaugeM).toBe(1.52);
    }
  });
});

describe('what the ground is made of', () => {
  it('is never water where something stands', async () => {
    const closeups = details.flatMap(({ closeups: ids = [] }) => ids);
    for (const id of closeups) {
      // Shares of plants, soil and paving; what is missing is water
      const { data, info } = await sharp(`public/textures/sites/close/${id}-kinds.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const middle = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * info.channels;
      expect(data[middle] + data[middle + 1] + data[middle + 2], id).toBeGreaterThan(150);
    }
  });
});

describe('trees from the map', () => {
  it('are conifers in the northern forests and broad-leaved in the tropics', () => {
    expect(groundOf('plesetsk-43-3').notes.conifers).toBe(true);
    expect(groundOf('kourou-ela-4').notes.conifers).toBeUndefined();
  });
});

describe('balls that protect antennas', () => {
  const { notes } = groundOf('ksat-svalsat');
  const domes = notes.things.filter(thing => 'round' in thing && thing.isDome);

  it('are found on the plateau of Svalsat', () => expect(domes.length).toBeGreaterThan(5));

  it('are as wide as the map says and reach the ground', () => {
    for (const dome of domes) {
      if (!('round' in dome)) continue;
      const box = boxOf(buildSurroundings({ ...notes, at: [0, 0], things: [dome] }, null).object);
      const [east, , radius] = dome.round;
      expect(box.max.x - east).toBeGreaterThan(radius * 0.93);
      expect(box.max.x - east).toBeLessThan(radius * 1.01);
      expect(box.max.y).toBeCloseTo(dome.top, 0);
      expect(box.min.y).toBeLessThanOrEqual(dome.ground);
    }
  });
});

describe('antennas without a dish', () => {
  it.each([['lofar-tile', 5, 0.5], ['lofar-dipole', 3, 1.8], ['skala', 1.6, 2]] as const)('builds a %s in its published size', (kind, width, height) => {
    const { min, max } = boxOf(buildFixedAntenna({ kind }));
    expect(max.y).toBeGreaterThan(height * 0.95);
    expect(max.y).toBeLessThan(height * 1.06);
    expect(max.x - min.x).toBeGreaterThan(width * 0.95);
  });

  it('puts the 256 surveyed antennas of each SKA-Low station within its 38 m circle, none inside another', () => {
    const stations = siteOf('ska-low').models.filter(({ spec }) => spec.type === 'fixed-antenna');
    expect(stations).toHaveLength(6);
    for (const { name, positions } of stations) {
      expect(positions, name).toHaveLength(256);
      const [east, north] = [0, 1].map(axis => positions.reduce((sum, position) => sum + position[axis], 0) / positions.length);
      for (const [k, [x, y]] of positions.entries()) {
        expect(Math.hypot(x - east, y - north), name).toBeLessThan(20.5);
        const nearest = Math.min(...positions.filter((_, other) => other !== k).map(([ox, oy]) => Math.hypot(ox - x, oy - y)));
        expect(nearest, name).toBeGreaterThan(1.5);
      }
    }
  });
});
