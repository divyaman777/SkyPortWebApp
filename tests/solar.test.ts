import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3 } from '@/lib/frames';
import { BODIES, getBody, radiusKm } from '@/lib/solar/bodies';
import { arrival, AU_KM, distanceKm, hostOf, offsetFromHost, positionOf, setSolarData, terrestrialDays, velocityOf } from '@/lib/solar/ephemeris';
import { anomalyAt, orbitShape } from '@/lib/solar/orbit-shape';
import { MOMENTS } from '@/lib/solar/moments';
import { axesOf, outwardAt } from '@/lib/solar/orientation';
import horizons from './fixtures/solar-horizons.json';

const readJson = (file: string) => JSON.parse(readFileSync(resolve(__dirname, '../public/data/solar', file), 'utf8'));

beforeAll(() => setSolarData({ moons: readJson('moons.json').orbits, tracks: { ...readJson('past-tracks.json').tracks, ...readJson('tracks.json').tracks }, orbiters: readJson('orbiters.json').orbiters }));

const degreesApart = (a: Vec3, b: Vec3) => (distanceKm(a, b) / Math.hypot(...b)) * (180 / Math.PI);

describe('positions against JPL Horizons', () => {
  const cases = horizons.samples.map(sample => ({ ...sample, r: sample.r as Vec3 }));

  it.each(cases.filter(({ center }) => center === 'sun'))('$id on $date', ({ id, days, r }) => {
    const position = positionOf(id, days)!;
    expect(degreesApart(position, r)).toBeLessThan(0.03); // about the width a planet's dot covers
  });

  it.each(cases.filter(({ center }) => center !== 'sun'))('$id around $center on $date', ({ id, days, r }) => {
    expect(degreesApart(offsetFromHost(id, days)!, r)).toBeLessThan(0.5);
  });
});

describe('known events', () => {
  const at = (id: string, date: string) => positionOf(id, terrestrialDays(new Date(date)))!;

  it('takes Apophis inside the ring of TV satellites on 13 April 2029', () => {
    const closest = distanceKm(at('apophis', '2029-04-13T21:46:00Z'), at('earth', '2029-04-13T21:46:00Z'));
    expect(closest).toBeGreaterThan(37000);
    expect(closest).toBeLessThan(39000);
  });

  it('takes Voyager 2 past Neptune on 25 August 1989', () => {
    const closest = distanceKm(at('voyager-2', '1989-08-25T03:56:00Z'), at('neptune', '1989-08-25T03:56:00Z'));
    expect(closest).toBeGreaterThan(28000);
    expect(closest).toBeLessThan(31000);
  });

  it('lines up the Sun, the Moon and Earth for the eclipse of 12 August 2026', () => {
    const [moon, earth] = [at('moon', '2026-08-12T17:46:00Z'), at('earth', '2026-08-12T17:46:00Z')];
    const toMoon = moon.map((x, k) => x - earth[k]) as Vec3;
    const toSun = earth.map(x => -x) as Vec3;
    const cosine = (toMoon[0] * toSun[0] + toMoon[1] * toSun[1] + toMoon[2] * toSun[2]) / (Math.hypot(...toMoon) * Math.hypot(...toSun));
    expect(Math.acos(cosine) * (180 / Math.PI)).toBeLessThan(1);
  });
});

describe('moments', () => {
  it.each(MOMENTS.filter(({ closestTo }) => closestTo))('$title: closest at $time', ({ time, bodyId, closestTo }) => {
    const moment = terrestrialDays(new Date(time));
    const gap = (days: number) => distanceKm(positionOf(bodyId, days)!, positionOf(closestTo!, days)!);
    const HOUR = 1 / 24;
    expect(gap(moment)).toBeLessThan(gap(moment - HOUR));
    expect(gap(moment)).toBeLessThan(gap(moment + HOUR));
  });

  it.each(MOMENTS.filter(({ closestTo }) => !closestTo))('$title: the Moon stands before the Sun', ({ time }) => {
    const [moon, earth] = ['moon', 'earth'].map(id => positionOf(id, terrestrialDays(new Date(time)))!);
    const toMoon = moon.map((x, k) => x - earth[k]) as Vec3;
    const alongSun = -(toMoon[0] * earth[0] + toMoon[1] * earth[1] + toMoon[2] * earth[2]) / Math.hypot(...earth);
    // The shadow's axis has to hit Earth
    expect(Math.sqrt(Math.hypot(...toMoon) ** 2 - alongSun ** 2)).toBeLessThan(6371);
  });
});

describe('Juno, after its arrival at Jupiter', () => {
  it.each([
    [9867.5, [1437968.46, -954681.16, -5128152.84]], // 7 January 2027, far out
    [9879.5, [106386.03, 391667.4, -1423070.43]], // 19 January 2027, on the way in
  ])('follows the orbit JPL has for day %d', (days, r) => {
    expect(hostOf('juno', days)).toBe('jupiter');
    expect(degreesApart(offsetFromHost('juno', days)!, r as Vec3)).toBeLessThan(0.5);
  });

  it('is shown at Jupiter for the years without a recorded orbit', () => {
    const days = terrestrialDays(new Date('2020-01-01T00:00:00Z'));
    expect(positionOf('juno', days)).toBeNull();
    expect(arrival('juno', days)?.world).toBe('jupiter');
    expect(arrival('juno', 9867.5)).toBeNull();
  });
});

describe('orbit shapes', () => {
  it('runs exactly through the body and closes to the known size', () => {
    const days = 9857;
    const r = positionOf('mars', days)!;
    const shape = orbitShape('mars', null, r, velocityOf('mars', days)!)!;
    expect(shape.a / AU_KM).toBeCloseTo(1.5237, 3);
    const anomaly = anomalyAt(shape, r);
    const onEllipse = shape.p.map((p, k) => shape.a * (p * (Math.cos(anomaly) - shape.e) + shape.q[k] * Math.sqrt(1 - shape.e ** 2) * Math.sin(anomaly))) as Vec3;
    expect(distanceKm(onEllipse, r) / Math.hypot(...r)).toBeLessThan(1e-6);
  });

  it('knows that visitors from other stars do not come back', () => {
    const days = terrestrialDays(new Date('2025-10-30T00:00:00Z'));
    expect(orbitShape('atlas-interstellar', null, positionOf('atlas-interstellar', days)!, velocityOf('atlas-interstellar', days)!)).toBeNull();
  });
});

describe('how worlds are turned', () => {
  // Incidence angles from the labels of photos taken straight down: LROC and HiRISE
  it.each([
    ['moon', 'M150361817L', '2011-01-22T18:55:58Z', { lat: 0.79, lon: 23.69 }, 62.54],
    ['mars', 'PSP_001521_2025', '2006-11-22T23:43:57Z', { lat: 22.27, lon: 312.05 }, 47.54],
  ])('has the Sun over the %s where photo %s found it', (world, _photo, time, place, incidence) => {
    const days = terrestrialDays(new Date(time));
    const up = outwardAt(getBody(world)!, place, days);
    const at = positionOf(world, days)!;
    const angle = Math.acos(-(up[0] * at[0] + up[1] * at[1] + up[2] * at[2]) / Math.hypot(...at)) * (180 / Math.PI);
    expect(Math.abs(angle - incidence)).toBeLessThan(0.3);
  });

  it('lets the Moon rock, as seen from Earth', () => {
    const days = terrestrialDays(new Date('1969-07-20T20:17:00Z'));
    const { prime } = axesOf(getBody('moon')!, days);
    const toEarth = offsetFromHost('moon', days)!.map(x => -x) as Vec3;
    const angle = Math.acos((prime[0] * toEarth[0] + prime[1] * toEarth[1] + prime[2] * toEarth[2]) / Math.hypot(...toEarth)) * (180 / Math.PI);
    expect(angle).toBeGreaterThan(6.5);
    expect(angle).toBeLessThan(8);
  });
});

describe('catalogue of worlds', () => {
  it('has a unique id and a position today for every body', () => {
    expect(new Set(BODIES.map(({ id }) => id)).size).toBe(BODIES.length);
    for (const { id, untracked, seenOn } of BODIES) if (!arrival(id, 9857) && !untracked && !seenOn) expect(positionOf(id, 9857), id).not.toBeNull();
  });

  it('gives every planet and moon a measured size, and a parent that exists', () => {
    for (const body of BODIES) {
      if (['planet', 'dwarf', 'moon'].includes(body.kind) && !['sedna', 'quaoar', 'gonggong'].includes(body.id)) expect(radiusKm(body), body.id).toBeGreaterThan(1);
      if (body.parent) expect(getBody(body.parent), body.id).toBeDefined();
    }
  });
});
