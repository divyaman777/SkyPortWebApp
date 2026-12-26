import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bearingOf, earthInSky } from '@/lib/landing/bearings';
import { LandingGround, type LandingDetails } from '@/lib/landing/landing-data';
import { LANDED_MODELS } from '@/lib/landing/landed-models';
import { getLandingPlace, LANDING_PLACES, landingPlaceOf } from '@/lib/landing/places';
import { parseSharedView } from '@/lib/share-link';
import { getBody, LANDED } from '@/lib/solar/bodies';

const PUBLIC = resolve(__dirname, '../public');
const detailsOf = (id: string): LandingDetails => JSON.parse(readFileSync(resolve(PUBLIC, `data/landing/${id}.json`), 'utf8'));
const groundOf = (id: string) => new LandingGround(detailsOf(id).squares, new Uint8Array(gunzipSync(readFileSync(resolve(PUBLIC, `data/landing/${id}.heights`)))));
const RADIUS_KM = { moon: 1737.4, mars: 3396.19 };

describe.each(LANDING_PLACES)('the ground at $name', ({ id, craft, world }) => {
  const details = detailsOf(id);

  it('has its photos, a date and a credit', () => {
    for (const { photo } of details.squares) expect(existsSync(resolve(PUBLIC, 'textures/landing', photo)), photo).toBe(true);
    expect(Number.isNaN(Date.parse(details.photo.takenAt!))).toBe(false);
    expect(details.photo.credit).not.toBe('');
    expect(details.world).toBe(world);
  });

  it('is where its craft landed', () => {
    expect(details.craft.map(({ id: craftId }) => craftId)).toEqual(craft);
    expect(Math.hypot(...details.craft[0].at)).toBeLessThan(65); // some metres lie between the published place and the photo
    const place = getBody(craft[0])!.place!;
    if (details.atLanding) return;
    expect(details.lat).toBeCloseTo(place.lat, 3);
    expect(details.lon).toBeCloseTo(place.lon, 3);
  });

  it('has the Sun where it stood when the photo was taken', () => {
    const sun = bearingOf('sun', world, details, new Date(details.photo.takenAt!), RADIUS_KM[world]);
    expect(sun.altitude).toBeCloseTo(details.sun.altitude, 1);
    expect(sun.altitude).toBeGreaterThan(5);
    expect(Math.abs(((sun.azimuth - details.sun.azimuth + 540) % 360) - 180)).toBeLessThan(0.2);
  });

  it('is measured from the craft up, and fits together where its squares meet', () => {
    const ground = groundOf(id);
    expect(ground.heightAt(0, 0)).toBeCloseTo(0, 1);
    for (const { size, at } of details.squares.slice(1)) {
      for (let k = -4; k <= 4; k++) {
        const [east, north] = [at[0] + size / 2, at[1] + (k / 10) * size];
        expect(Math.abs(ground.heightAt(east - 0.01, north) - ground.heightAt(east + 0.01, north)), `${size} m square`).toBeLessThan(size > 1000 ? 6 : 1);
      }
    }
  });
});

describe('landing places', () => {
  it('has the first landing with people, and rovers on Mars', () => {
    expect(getLandingPlace('apollo-11')?.world).toBe('moon');
    expect(landingPlaceOf('curiosity')?.world).toBe('mars');
  });

  it('shows Earth high over the crews and never over the far side', () => {
    for (const { id, world } of LANDING_PLACES) {
      const details = detailsOf(id);
      if (world === 'mars') expect(details.earth, id).toBeUndefined();
      else if (Math.abs(details.lon) < 70) expect(details.earth!.altitude, id).toBeGreaterThan(0);
    }
    expect(detailsOf('change-4').earth!.altitude).toBeLessThan(0);
    // Armstrong and Aldrin photographed Earth about 60° above the western horizon
    const earth = earthInSky(detailsOf('apollo-11'), new Date('1969-07-20T21:00:00Z'));
    expect(earth.altitude).toBeGreaterThan(55);
    expect(earth.altitude).toBeLessThan(65);
    expect(earth.azimuth).toBeGreaterThan(250);
    expect(earth.azimuth).toBeLessThan(290);
  });

  it('had the Sun low in the east when Apollo 11 came down', () => {
    const sun = bearingOf('sun', 'moon', detailsOf('apollo-11'), new Date('1969-07-20T20:17:00Z'), RADIUS_KM.moon);
    expect(sun.altitude).toBeCloseTo(10.8, 0); // NASA's mission report
    expect(sun.azimuth).toBeGreaterThan(80);
    expect(sun.azimuth).toBeLessThan(95);
  });

  it('opens from a link, by place or by craft', () => {
    expect(parseSharedView('?landing=apollo-11').place).toEqual({ world: 'landing', id: 'apollo-11' });
    expect(parseSharedView('?landing=Yutu').place).toEqual({ world: 'landing', id: 'yutu' });
    expect(parseSharedView('?landing=atlantis').place).toBeNull();
  });
});

describe('models of what landed', () => {
  it('belongs to craft that exist, and has its files', () => {
    const known = new Set(LANDED.map(({ id }) => id));
    for (const [id, { file, leftBehind }] of Object.entries(LANDED_MODELS)) {
      expect(known.has(id), id).toBe(true);
      for (const name of [file, leftBehind?.file]) if (name) expect(existsSync(resolve(PUBLIC, `models/${name}.glb`)), name).toBe(true);
    }
  });
});
