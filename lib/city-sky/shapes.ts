/** What the forecast for a city consists of. Apart from the mathematics, which only loads once the page is there. */

import type { SkyBody, SkySpot } from '../tonight/evening';

/** Orbits as the catalogue has them: two lines for each craft. */
export type OrbitLines = [noradId: number, line1: string, line2: string][];

export const DAYS_AHEAD = 10;
export const ISS = 25544;

export type Moment = SkySpot & { at: Date };

export interface CityPass {
  craftId: number;
  craft: string;
  first: Moment;
  highest: Moment;
  last: Moment;
  /** Goes dark in the middle of the sky, in the Earth's shadow. */
  fades: boolean;
  /** At its best. Null where nobody has measured how bright the craft is. */
  magnitude: number | null;
  /** From where it appears to where it is gone. */
  path: SkySpot[];
}

export interface PlanetNote extends SkyBody {
  /** When it stands highest in the hours of darkness. */
  at: Date;
}

export interface NightSky {
  /** Null where it does not get dark. */
  darkness: { from: Date; until: Date } | null;
  planets: PlanetNote[];
  moon: { /** 0 new, 90 first quarter, 180 full */ angle: number; litShare: number; /** While it is dark. */ upFrom: Date | null; upUntil: Date | null };
}

export interface CityForecast {
  from: Date;
  passes: CityPass[];
  /** The space station if it comes at all, or else a good pass of another craft, and what is in the sky at its best moment. */
  next: { pass: CityPass; landmarks: Landmark[] } | null;
  night: NightSky;
}

export interface Landmark extends SkySpot { name: string; magnitude: number; kind: 'star' | 'planet' | 'moon' }
