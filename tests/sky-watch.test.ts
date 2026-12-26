import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { eciToEcf, gstime, propagate, twoline2satrec, type EciVec3 } from 'satellite.js';
import type { CatalogEntry } from '@/lib/catalog';
import { catalogAt, publishKeyframes } from '@/lib/catalog-positions';
import type { CatalogKeyframe } from '@/lib/catalog.worker';
import type { Vec3 } from '@/lib/frames';
import { createRegistrySatellites } from '@/lib/live-satellites';
import { noradIdOf } from '@/lib/norad-id.mjs';
import {
  getStateVector, isSkyDark, lookAnglesFrom, observerAxes, predictPasses, registerTLE,
} from '@/lib/satellite-engine';
import type { SatelliteCategory } from '@/lib/satellite-data';
import { compass, nextVisiblePass, surveySky, upcomingPasses, visibleNow } from '@/lib/sky-watch';
import { isStarlink } from '@/lib/starlink-links';

const file = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));
const NOW = new Date(file.generatedAt);
const PLACES = [
  { lat: 19.07, lon: 72.88 }, { lat: 51.5, lon: -0.13 }, { lat: -33.9, lon: 151.2 }, { lat: 78.2, lon: 15.6 }, { lat: 0, lon: 0 },
];

const all = (file.sats as [string, SatelliteCategory, string, string][]).map(([name, category, line1, line2]): CatalogEntry =>
  ({ noradId: noradIdOf(line1), name, category, line1, line2 }));
// NOAA-19 is retired, so the list of active satellites no longer has it
const TRACKED_IDS = [25544, 48274, 20580, 60133, 51850, 49260, 43017];
all.filter(entry => TRACKED_IDS.includes(entry.noradId)).forEach(entry => registerTLE(entry.noradId, entry.line1, entry.line2));
const entries = all.filter(entry => !TRACKED_IDS.includes(entry.noradId));
const satrecs = entries.map(entry => twoline2satrec(entry.line1, entry.line2));

/** What the worker computes, without a worker. */
function keyframe(ms: number): CatalogKeyframe {
  const [positions, velocities] = [new Float32Array(entries.length * 4), new Float32Array(entries.length * 4)];
  satrecs.forEach((satrec, i) => {
    const { position, velocity } = propagate(satrec, new Date(ms)) as { position: EciVec3<number>; velocity: EciVec3<number> };
    if (!position || !Number.isFinite(position.x)) return;
    positions.set([position.x, position.y, position.z, 1], i * 4);
    velocities.set([velocity.x, velocity.y, velocity.z, 0], i * 4);
  });
  return { ms, positions, velocities, links: null };
}

const tracked = createRegistrySatellites().filter(satellite => TRACKED_IDS.includes(satellite.noradId));

describe('an observer on the ground', () => {
  it('stands where satellite.js puts them, with "up" pointing at the zenith', () => {
    for (const { lat, lon } of PLACES) {
      const { origin, up } = observerAxes(lat, lon, NOW);
      expect(Math.hypot(...up)).toBeCloseTo(1, 9);
      expect(Math.hypot(...origin)).toBeGreaterThan(6356);
      expect(Math.hypot(...origin)).toBeLessThan(6379);
      const overhead = origin.map((c, i) => c + up[i] * 500) as Vec3;
      expect(lookAnglesFrom(lat, lon, overhead, NOW).elevation).toBeGreaterThan(89.99);
      const ecf = eciToEcf({ x: origin[0], y: origin[1], z: origin[2] }, gstime(NOW));
      expect((Math.atan2(ecf.y, ecf.x) * 180) / Math.PI).toBeCloseTo(lon, 6);
    }
  });

  it('names directions', () => {
    expect([0, 44, 90, 200, 337, 359.9].map(compass)).toEqual(['N', 'NE', 'E', 'S', 'NW', 'N']);
  });
});

describe('what is above an observer', () => {
  publishKeyframes(entries, [keyframe(NOW.getTime() - 10000), keyframe(NOW.getTime() + 20000)]);

  it('counts exactly the satellites over the horizon', () => {
    for (const place of PLACES) {
      const survey = surveySky(place, NOW, tracked);
      const isUp = (r: Vec3) => lookAnglesFrom(place.lat, place.lon, r, NOW).elevation > 0;
      const exact = entries.filter((_, i) => {
        const { position } = propagate(satrecs[i], NOW) as { position: EciVec3<number> };
        return position && Number.isFinite(position.x) && isUp([position.x, position.y, position.z]);
      });
      const exactTracked = tracked.filter(satellite => isUp(getStateVector(satellite, NOW)!.r));
      expect(survey.isComplete).toBe(true);
      expect(Math.abs(survey.total - exact.length - exactTracked.length)).toBeLessThanOrEqual(1); // one may be just rising
      expect(Math.abs(survey.starlinks - exact.filter(entry => isStarlink(entry.name)).length)).toBeLessThanOrEqual(1);
      expect(survey.total).toBeGreaterThan(200);
    }
  });

  it('suggests a varied handful, highest first, without docked ships', () => {
    for (const place of PLACES) {
      const { highlights } = surveySky(place, NOW, tracked);
      expect(highlights).toHaveLength(5);
      expect(highlights.filter(({ name }) => isStarlink(name)).length).toBeLessThanOrEqual(2);
      const elevations = highlights.map(({ elevation }) => elevation);
      expect(elevations).toEqual([...elevations].sort((a, b) => b - a));
      expect(elevations.at(-1)).toBeGreaterThan(10);
    }
    const { r } = getStateVector({ noradId: 25544 }, NOW)!;
    const { latitude, longitude } = subpoint(r);
    const underIss = surveySky({ lat: latitude, lon: longitude }, NOW, tracked).highlights;
    expect(underIss[0]).toMatchObject({ name: 'ISS (ZARYA)', type: 'Space Station' });
    expect(underIss[0].distanceKm).toBeGreaterThan(390);
    expect(underIss[0].distanceKm).toBeLessThan(450);
    expect(underIss.filter(({ name }) => /SOYUZ|PROGRESS|DRAGON|CYGNUS|ISS/.test(name))).toHaveLength(1);
  });

  it('falls back to the hand-modelled satellites when the catalogue does not cover the time', () => {
    const later = new Date(NOW.getTime() + 3600000);
    expect(catalogAt(later)).toBeNull();
    const survey = surveySky(PLACES[0], later, tracked);
    expect(survey.isComplete).toBe(false);
    expect(survey.total).toBeLessThanOrEqual(tracked.length);
  });
});

function subpoint([x, y, z]: Vec3): { latitude: number; longitude: number } {
  const longitude = ((Math.atan2(y, x) - gstime(NOW)) * 180) / Math.PI;
  return { latitude: (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI, longitude: ((longitude + 540) % 360) - 180 };
}

describe('passes', () => {
  it('skips ahead without missing or moving a pass', () => {
    const STEP_MS = 30000;
    for (const { lat, lon } of PLACES) {
      for (const noradId of [25544, 20580, 49260]) {
        const starts: number[] = [];
        let wasUp = false;
        for (let t = 0; t < 24 * 3600000; t += STEP_MS) {
          const date = new Date(NOW.getTime() + t);
          const isUp = lookAnglesFrom(lat, lon, getStateVector({ noradId }, date)!.r, date).elevation > 0;
          if (isUp && !wasUp) starts.push(date.getTime());
          wasUp = isUp;
        }
        const found = predictPasses(noradId, lat, lon, { from: NOW, hours: 24 }).map(pass => pass.start.getTime());
        expect(found).toEqual(wasUp ? starts.slice(0, found.length) : starts);
        expect(starts.length - found.length).toBeLessThanOrEqual(1); // one still under way at the end
      }
    }
  });

  it('says when and where the next bright one appears, and there it is', () => {
    for (const place of PLACES.slice(0, 3)) {
      const next = nextVisiblePass(place, NOW, 5);
      const listed = upcomingPasses(place, NOW, 120).find(pass => pass.firstSeen) ?? null;
      expect(next).toEqual(listed);
      if (!next) continue;
      const { at, azimuth, elevation } = next.firstSeen!;
      expect(at.getTime()).toBeGreaterThanOrEqual(next.start.getTime());
      expect(at.getTime()).toBeLessThanOrEqual(next.end.getTime());
      expect(isSkyDark(place.lat, place.lon, at)).toBe(true);
      expect(visibleNow(place, at)).toContainEqual({ name: next.name, azimuth, elevation });
      const justBefore = visibleNow(place, new Date(at.getTime() - 30000)).map(({ name }) => name);
      expect(justBefore).not.toContain(next.name);
    }
  });
});

describe('the orbits that passes follow from', () => {
  it('are noticed when they arrive, so that a panel opened earlier searches again', async () => {
    vi.resetModules(); // a page that has just been opened knows no orbits
    const engine = await import('@/lib/satellite-engine');
    const { brightOrbits } = await import('@/lib/sky-watch');
    const seen = [brightOrbits()];
    for (const noradId of [25544, 48274]) {
      const { line1, line2 } = all.find(entry => entry.noradId === noradId)!;
      engine.registerTLE(noradId, line1, line2);
      seen.push(brightOrbits());
    }
    expect(seen[0]).toBe('');
    expect(new Set(seen).size).toBe(3);
  });
});
