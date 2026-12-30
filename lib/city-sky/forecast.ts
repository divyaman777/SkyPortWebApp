/**
 * forecast.ts
 *
 * What can be seen over a city in the coming days: worked out when the site is
 * built, so that the page is there without any script, and again in the
 * visitor's browser from that very moment on.
 */

import * as Astronomy from 'astronomy-engine';
import { MIN_VIEWING_ELEVATION, predictPasses, registerTLE } from '../satellite-engine';
import { CRAFTS, darkHours, followPass, LocalSky, moonIn, planetsIn, starDirection, type NamedStar, type Pass, type Place, type SkySpot, type TrackPoint } from '../tonight/evening';
import { worthOf } from './words';
import { DAYS_AHEAD, ISS, type CityForecast, type CityPass, type Landmark, type Moment, type NightSky, type OrbitLines, type PlanetNote } from './shapes';

// ─── Passes ──────────────────────────────────────────────────

const PATH_POINTS = 16;

/** Exact enough for words and a chart, and short in the page. */
const round = (degrees: number): number => Math.round(degrees * 10) / 10;
const spotOf = ({ azimuth, elevation }: SkySpot): SkySpot => ({ azimuth: round(azimuth), elevation: round(elevation) });
const momentOf = (point: TrackPoint): Moment => ({ at: point.at, ...spotOf(point) });

function summarise({ craft, track, first, highest, last, fades }: Pass): CityPass {
  const seen = track.filter(({ at }) => at >= first.at && at <= last.at);
  const step = Math.max(1, Math.ceil(seen.length / PATH_POINTS));
  const magnitudes = seen.flatMap(({ magnitude }) => magnitude ?? []);
  return {
    craftId: craft.noradId, craft: craft.name, fades,
    first: momentOf(first), highest: momentOf(highest), last: momentOf(last),
    magnitude: magnitudes.length ? round(Math.min(...magnitudes)) : null,
    path: seen.filter((_, k) => k % step === 0 || k === seen.length - 1).map(spotOf),
  };
}

const LONGEST_PASS_MS = 12 * 60_000;
/** The search goes in steps of half a minute. From a full one on, it finds the same seconds whenever it is started. */
const GRID_MS = 30_000;

/** Every pass of the space station that can be seen without a telescope and is not over yet, and the good ones of others, the soonest first. */
function passesOver(place: Place, from: Date): CityPass[] {
  const earlier = new Date(Math.floor((from.getTime() - LONGEST_PASS_MS) / GRID_MS) * GRID_MS); // so that one which has begun is found from its start
  return CRAFTS.flatMap(craft =>
    predictPasses(craft.noradId, place.lat, place.lon, { from: earlier, hours: DAYS_AHEAD * 24, minElevation: MIN_VIEWING_ELEVATION, visibleOnly: true })
      .flatMap(pass => followPass(place, craft, pass) ?? []))
    .filter(({ last }) => last.at > from)
    .sort((a, b) => a.first.at.getTime() - b.first.at.getTime())
    .map(summarise)
    .filter(pass => pass.craftId === ISS || worthOf(pass) !== 'low');
}

// ─── The coming night ────────────────────────────────────────

const FAINTEST_PLANET = 2; // Mercury can be fainter, and then nobody finds it

function nightOver(place: Place, from: Date): NightSky {
  const { night, deepest } = darkHours(place, from);
  const skies = night.map(at => new LocalSky(place, at));
  const planets = new Map<string, PlanetNote>();
  for (const sky of skies) {
    for (const planet of planetsIn(sky)) {
      const isHigher = planet.elevation > (planets.get(planet.name)?.elevation ?? MIN_VIEWING_ELEVATION);
      if (isHigher && planet.magnitude < FAINTEST_PLANET) planets.set(planet.name, { ...planet, at: sky.at });
    }
  }
  const moonUp = skies.filter(sky => moonIn(sky).elevation > 0);
  const middle = deepest.at;
  return {
    darkness: night.length ? { from: night[0], until: night.at(-1)! } : null,
    planets: [...planets.values()].sort((a, b) => a.magnitude - b.magnitude),
    moon: {
      angle: Astronomy.MoonPhase(middle),
      litShare: Astronomy.Illumination(Astronomy.Body.Moon, middle).phase_fraction,
      upFrom: moonUp[0]?.at ?? null,
      upUntil: moonUp.at(-1)?.at ?? null,
    },
  };
}


// ─── What else is in the sky during a pass ───────────────────

const LOWEST_LANDMARK = 8; // degrees

/** The Moon, planets and bright stars that people can find their way by. */
function landmarksAt(place: Place, stars: NamedStar[], at: Date): Landmark[] {
  const sky = new LocalSky(place, at);
  return [
    { ...moonIn(sky), kind: 'moon' as const },
    ...planetsIn(sky).filter(({ magnitude }) => magnitude < FAINTEST_PLANET).map(planet => ({ ...planet, kind: 'planet' as const })),
    ...stars.map(([name, ra, dec, magnitude]) => ({ name, magnitude, kind: 'star' as const, ...sky.spotOf(starDirection(ra, dec)) })),
  ].filter(({ elevation }) => elevation > LOWEST_LANDMARK).map(({ name, magnitude, kind, ...spot }) => ({ name, magnitude: round(magnitude), kind, ...spotOf(spot) }));
}

/** Days since the orbits were measured: the older they are, the further off the times. */
export function orbitAge(orbits: OrbitLines, now: Date): number {
  const ages = orbits.map(([, line1]) => {
    const [year, day] = [Number(line1.slice(18, 20)), Number(line1.slice(20, 32))];
    return (now.getTime() - Date.UTC(2000 + year, 0, 1)) / 86_400_000 - (day - 1);
  });
  return Math.max(...ages);
}

/** @param stars the brightest ones, to find one's way by */
export function forecast(place: Place, orbits: OrbitLines, stars: NamedStar[], from: Date): CityForecast {
  orbits.forEach(([noradId, line1, line2]) => registerTLE(noradId, line1, line2));
  const passes = passesOver(place, from);
  const next = passes.find(({ craftId }) => craftId === ISS) ?? passes[0] ?? null;
  return { from, passes, night: nightOver(place, from), next: next && { pass: next, landmarks: landmarksAt(place, stars, next.highest.at) } };
}
