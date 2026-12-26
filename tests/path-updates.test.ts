import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { orbiterEnd } from '@/lib/orbiter-path.mjs';
import { applyUpdates, fetchPathUpdates, trackEnd, type Paths, type PathUpdates } from '@/lib/solar/path-updates';
import { trackPosition, type TrackSegment } from '@/lib/track.mjs';
import { agrees, orbitsAgree } from '../scripts/solar/compare-paths.mjs';
import { dayOf, endInMessage, isoDayOf } from '../scripts/solar/horizons.mjs';
import { refreshAll } from '../scripts/solar/refresh-all.mjs';

const readJson = (name: string) => JSON.parse(readFileSync(resolve(__dirname, '../public/data/solar', name), 'utf8'));

/** Moves along x at an even speed of 1 km/s, with a point every ten days. */
function straightPath(from: number, to: number, start = 1e8, center = 'sun'): TrackSegment {
  const t = Array.from({ length: Math.round((to - from) / 10) + 1 }, (_, k) => from + k * 10);
  return { center, t, r: t.flatMap(day => [start + day * 86400, 0, 0]), v: t.flatMap(() => [1, 0, 0]) };
}
const orbit = (from: number, records: number, size = 5000) =>
  ({ host: 'moon', from, step: 1, rate: 3, errorKm: 1, at: Array.from({ length: records }, () => [size, 0, 0.1, 0, 0.2, 1] as [number, number, number, number, number, number]) });

const MADE = { tracks: '2026-12-26T17:00:00.000Z', orbiters: '2026-12-26' };
const NEWER = '2027-01-04T05:43:00.000Z';
const OLDER = '2026-12-20T05:43:00.000Z';
const site: Paths = { tracks: { craft: [straightPath(0, 100)] }, orbiters: { probe: orbit(0, 100) } };
const update = (generatedAt: string, parts: Partial<Paths>): PathUpdates => ({ generatedAt, tracks: {}, orbiters: {}, ...parts });

describe('laying refreshed paths over the ones of the site', () => {
  it('carries a path on without losing the years before', () => {
    const { tracks } = applyUpdates(site, update(NEWER, { tracks: { craft: [straightPath(60, 200)] } }), MADE);
    for (const day of [0, 33, 59, 60, 61, 99, 101, 200]) {
      expect(trackPosition(tracks.craft, day)!.r[0]).toBeCloseTo(1e8 + day * 86400, 0);
    }
    expect(trackPosition(tracks.craft, 201)).toBeNull();
  });

  it('believes the new prediction where the old one said something else', () => {
    const { tracks } = applyUpdates(site, update(NEWER, { tracks: { craft: [straightPath(60, 80, 2e8)] } }), MADE);
    expect(trackPosition(tracks.craft, 75)!.r[0]).toBeCloseTo(2e8 + 75 * 86400, 0);
    expect(trackEnd(tracks.craft)).toBe(80); // the old one went on until 100
  });

  it('keeps the paths of the site when those are newer and reach as far', () => {
    const old = update(OLDER, { tracks: { craft: [straightPath(60, 90, 2e8)] }, orbiters: { probe: orbit(0, 50) } });
    expect(applyUpdates(site, old, MADE)).toEqual(site);
  });

  it('takes an older path that reaches further, after the site was rebuilt with short ones', () => {
    const old = update(OLDER, { tracks: { craft: [straightPath(60, 150)] }, orbiters: { probe: orbit(0, 300) } });
    const { tracks, orbiters } = applyUpdates(site, old, MADE);
    expect(trackEnd(tracks.craft)).toBe(150);
    expect(orbiterEnd(orbiters.probe)).toBe(299);
  });

  it('ignores spacecraft that the site does not know', () => {
    expect(applyUpdates(site, update(NEWER, { tracks: { other: [straightPath(0, 10)] } }), MADE)).toEqual(site);
  });
});

describe('fetching refreshed paths', () => {
  const answer = (body: string, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })));
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('gives what was published', async () => {
    const published = update(NEWER, { orbiters: { probe: orbit(0, 3) } });
    answer(JSON.stringify(published));
    expect(await fetchPathUpdates('https://example.org/paths.json')).toEqual(published);
  });

  it.each([['nothing there', '404: Not Found', 404], ['a broken file', '{"tracks":', 200], ['an incomplete file', '{"tracks":{}}', 200], ['an empty value', 'null', 200]])(
    'goes on without them: %s', async (_, body, status) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      answer(body, status);
      expect(await fetchPathUpdates('https://example.org/paths.json')).toBeNull();
    });
});

describe('how far JPL predicts a path', () => {
  it('is read from the answer to asking for too much', () => {
    expect(endInMessage('\nNo ephemeris for target "DSCOVR (spacecraft)" after A.D. 2027-JAN-11 00:01:09.1842 TDB\n')).toBe('2027-01-11');
    expect(endInMessage('No ephemeris for target "TGO" after A.D. 2039-DEC-04 00:01:09.1842 TDB')).toBe('2039-12-04');
  });

  it('stays unknown when the answer says something else', () => {
    expect(endInMessage('No ephemeris for target "MMX (spacecraft)" prior to A.D. 2026-OCT-19 07:00:00.0000 TDB')).toBeNull();
    expect(endInMessage('Service unavailable')).toBeNull();
  });

  it('counts days the same way back and forth', () => {
    expect(isoDayOf(dayOf('2027-01-11'))).toBe('2027-01-11');
  });
});

describe('checking a new path against the old one', () => {
  const madeAt = dayOf(MADE.orbiters);

  it('accepts the same path and refuses one that is somewhere else', () => {
    const { dscovr, hera } = readJson('tracks.json').tracks as Record<string, TrackSegment[]>;
    expect(agrees(dscovr, dscovr, madeAt - 30, madeAt)).toBe(true);
    const moved = (track: TrackSegment[], share: number) => track.map(segment => ({ ...segment, r: segment.r.map(x => x * (1 + share)) }));
    expect(agrees(moved(dscovr, 0.1), dscovr, madeAt - 30, madeAt)).toBe(false);
    expect(agrees(moved(hera, 0.01), hera, madeAt - 30, madeAt)).toBe(false);
  });

  it('refuses a path that has no day in common with the old one', () => {
    expect(agrees([straightPath(200, 300)], [straightPath(0, 100)], 0, 300)).toBe(false);
  });

  it('compares orbits by size, shape and plane', () => {
    const { hope } = readJson('orbiters.json').orbiters;
    expect(orbitsAgree(hope, hope, madeAt)).toBe(true);
    expect(orbitsAgree(orbit(0, 100, 6000), orbit(0, 100), 50)).toBe(false);
    expect(orbitsAgree({ ...orbit(0, 100), host: 'mars' }, orbit(0, 100), 50)).toBe(false);
  });
});

describe('refreshing many spacecraft', () => {
  it('keeps what was published before for one that fails, and says so', async () => {
    const warn = vi.fn();
    const refresh = async ({ id }: { id: string }) => {
      if (id !== 'fine') throw new Error('JPL is closed');
      return { path: 'new' };
    };
    const { paths, refreshed } = await refreshAll([{ id: 'fine' }, { id: 'failing' }, { id: 'unheard-of' }], { failing: { path: 'last week' }, fine: { path: 'last week' } }, refresh, warn);
    expect(paths).toEqual({ fine: { path: 'new' }, failing: { path: 'last week' } });
    expect(refreshed).toBe(1);
    expect(warn.mock.calls.flat()).toEqual(['failing was not refreshed: JPL is closed', 'unheard-of was not refreshed: JPL is closed']);
  });
});
