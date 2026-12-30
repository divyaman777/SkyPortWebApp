/**
 * goal.ts
 *
 * What the visitor looks for, and where to lead them: to the thing itself if it is
 * up, or else to where it will come up.
 */

import * as THREE from 'three';
import { clockTime, dayWords } from '../clock-words';
import { LocalSky, type Pass, type Place } from '../tonight/evening';
import { directionWords } from '../sky-words';
import { eyeNote } from './eye';
import { spotOf, towards } from './phone-pose';
import { bodiesIn, craftOf, nextPass, nextRise, starsIn, stationIn, type BrightStar, type Thing } from './things';

export interface Goal {
  id: string;
  name: string;
  /** Where it comes up, while it is down. */
  meetingPoint: THREE.Vector3 | null;
  /** The next time a station can be seen. */
  pass: Pass | null;
  /** "It comes up tonight at 9:14 PM in the east", or when a station that is up is at its highest. */
  note: string | null;
  /** When to work this out again. */
  until: number;
}

const HOUR_MS = 3_600_000;

/** "tonight at 9:14 PM" */
function whenWords(at: Date, now: Date): string {
  const day = dayWords(at, now);
  return `${/^(Tonight|Tomorrow|This)/.test(day) ? day.charAt(0).toLowerCase() + day.slice(1) : `on ${day}`} at ${clockTime(at)}`;
}

/** Everything that can be looked for by name. Satellites of the long list are not among them. */
export const thingsIn = (sky: LocalSky, stars: BrightStar[]): Thing[] => [...bodiesIn(sky), ...starsIn(sky, stars)];

function passWords({ highest, last }: Pass, now: Date): string {
  const gone = `gone at ${clockTime(last.at)}`;
  return highest.at > now ? `Flying over you now. Highest at ${clockTime(highest.at)} in the ${directionWords(highest.azimuth)}, ${gone}` : `Flying over you now, ${gone}`;
}

function stationGoal(id: string, place: Place, now: Date): Goal | null {
  const craft = craftOf(id);
  const station = craft && stationIn(new LocalSky(place, now), craft);
  if (!station) return null;
  const pass = nextPass(place, craft, now);
  const isPassing = !!pass && pass.track[0].at <= now;
  const base = { id, name: craft.name, until: pass ? pass.last.at.getTime() : now.getTime() + HOUR_MS };
  if (station.elevation > 0) {
    // It may be up without being visible: then it is soon down again
    return { ...base, meetingPoint: null, pass: isPassing ? pass : null, note: isPassing ? passWords(pass, now) : null, until: Math.min(base.until, now.getTime() + 30_000) };
  }
  if (!pass) return { ...base, meetingPoint: null, pass: null, note: 'It cannot be seen from here in the next five days' };
  const { first } = pass;
  return {
    ...base, pass, meetingPoint: towards(first.azimuth, first.elevation), until: Math.min(base.until, pass.track[0].at.getTime() + 1000),
    note: `You can see it ${whenWords(first.at, now)}. It appears in the ${directionWords(first.azimuth)}`,
  };
}

export function findGoal(id: string, place: Place, stars: BrightStar[], now: Date): Goal | null {
  if (craftOf(id)) return stationGoal(id, place, now);
  const thing = thingsIn(new LocalSky(place, now), stars).find(other => other.id === id);
  if (!thing) return null;
  const base = { id, name: thing.name, pass: null, until: now.getTime() + 5 * 60_000 };
  if (thing.elevation > 0) return { ...base, meetingPoint: null, note: null };
  const rises = nextRise(thing, stars, place, now);
  if (!rises) return { ...base, meetingPoint: null, note: 'It never comes up where you are' };
  const { direction } = thingsIn(new LocalSky(place, rises), stars).find(other => other.id === id)!;
  const { azimuth } = spotOf(direction);
  return { ...base, meetingPoint: towards(azimuth, 1), note: `It comes up ${whenWords(rises, now)} in the ${directionWords(azimuth)}`, until: Math.min(base.until, rises.getTime() + 1000) };
}

const SOON_MS = 20 * 60_000;
const WELL_UP = 8; // degrees: above most roofs and trees

/** What to lead a newcomer to, so that they find something at once. */
export function firstGoal(place: Place, stars: BrightStar[], now: Date, sunElevation: number): string {
  const station = 'station-25544';
  const pass = nextPass(place, craftOf(station)!, now);
  if (pass && pass.first.at.getTime() - now.getTime() < SOON_MS) return station;
  const things = thingsIn(new LocalSky(place, now), stars).filter(({ kind, elevation }) => kind !== 'sun' && elevation > WELL_UP);
  const best = things.filter(({ magnitude }) => eyeNote(magnitude!, sunElevation).isVisible).sort((a, b) => a.magnitude! - b.magnitude!)[0];
  return best?.id ?? things.find(({ kind }) => kind === 'moon')?.id ?? station;
}

const TOO_NEAR_SUN = 25; // degrees

/** Something bright to check the compass by: the Moon, or a planet or star that nobody can mistake. Never the Sun. */
export function lineUpWith(things: Thing[], sunElevation: number): Thing | null {
  const sun = things.find(({ kind }) => kind === 'sun')!;
  const fits = things.filter(({ kind, magnitude, elevation, direction }) =>
    kind !== 'sun' && elevation > WELL_UP && elevation < 75 && magnitude !== null
    && (sun.elevation < -1 || THREE.MathUtils.radToDeg(direction.angleTo(sun.direction)) > TOO_NEAR_SUN)
    && (kind === 'moon' ? magnitude < -6 : magnitude < 1.3 && eyeNote(magnitude, sunElevation).isVisible));
  return fits.sort((a, b) => a.magnitude! - b.magnitude!)[0] ?? null;
}
