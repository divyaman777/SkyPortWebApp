import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { propagate, twoline2satrec, type EciVec3 } from 'satellite.js';
import { noradIdOf } from '@/lib/norad-id.mjs';
import { FIRST_LASER_NORAD_ID, findLaserLinks, isStarlink } from '@/lib/starlink-links';

const file = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));
const sats: [string, string, string, string][] = file.sats;

describe('bundled catalogue', () => {
  it('covers the active satellites, each with a usable orbit', () => {
    expect(sats.length).toBeGreaterThan(10000);
    const when = new Date(file.generatedAt);
    const failed = sats.filter(([, , line1, line2]) => !propagate(twoline2satrec(line1, line2), when).position);
    expect(failed.length / sats.length).toBeLessThan(0.005);
  });

  it('includes the satellites launched since numbers passed 99999', () => {
    const numbers = sats.map(([, , line1]) => noradIdOf(line1));
    expect(numbers.filter(n => n > 99999).length).toBeGreaterThan(1000);
    expect(new Set(numbers).size).toBe(sats.length);
  });

  it('puts well-known satellites in the right category', () => {
    const categoryOf = (name: string) => sats.find(([n]) => n === name)?.[1];
    expect(categoryOf('ISS (ZARYA)')).toBe('SPACE_STATION');
    expect(categoryOf('CSS (TIANHE)')).toBe('SPACE_STATION');
    expect(categoryOf('LANDSAT 9')).toBe('EARTH_OBS');
    expect(categoryOf('GOES 19')).toBe('WEATHER_SAT');
    expect(categoryOf('SOYUZ-MS 29')).toBe('SPACE_STATION'); // numbered 100057
    expect(sats.filter(([name, category]) => isStarlink(name) && category !== 'COMMS')).toHaveLength(0);
  });
});

describe('estimated laser links', () => {
  const starlinks = sats.filter(([name, , line1]) => isStarlink(name) && noradIdOf(line1) >= FIRST_LASER_NORAD_ID);
  const positions = new Float32Array(starlinks.length * 4);
  const velocities = new Float32Array(starlinks.length * 4);
  const when = new Date(file.generatedAt);
  starlinks.forEach(([, , line1, line2], i) => {
    const { position, velocity } = propagate(twoline2satrec(line1, line2), when);
    if (!position) return;
    const [p, v] = [position as EciVec3<number>, velocity as EciVec3<number>];
    positions.set([p.x, p.y, p.z, 1], i * 4);
    velocities.set([v.x, v.y, v.z, 0], i * 4);
  });
  const links = findLaserLinks(positions, velocities, Uint32Array.from(starlinks.keys()));

  it('connects most satellites, each link once', () => {
    const connected = new Set(links);
    expect(connected.size / starlinks.length).toBeGreaterThan(0.8);
    const pairs = new Set<string>();
    for (let i = 0; i < links.length; i += 2) {
      pairs.add([links[i], links[i + 1]].sort((a, b) => a - b).join('-'));
    }
    expect(pairs.size).toBe(links.length / 2);
  });

  it('never needs a beam to pass through the atmosphere', () => {
    for (let i = 0; i < links.length; i += 2) {
      const [a, b] = [links[i] * 4, links[i + 1] * 4];
      const midpoint = [0, 1, 2].map(k => (positions[a + k] + positions[b + k]) / 2);
      expect(Math.hypot(...midpoint)).toBeGreaterThan(6371 + 80);
    }
  });
});
