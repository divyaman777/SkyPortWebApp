/**
 * plan.ts
 *
 * Chooses when a ride departs: at a moment in the next days when the space
 * station really comes past the visitor's city in daylight. So the meeting on
 * the way up is one that takes place.
 */

import { observerEci, type SatellitePosition } from '@/lib/satellite-engine';
import { dot, sunPosition } from '@/lib/frames';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';
import { startOf } from './film';

export interface RideCity {
  name: string;
  place: string;
  lat: number;
  lon: number;
  timeZone: string;
}

export interface RidePlan {
  city: RideCity;
  /** Film time 0. The clock then runs at its true speed for the whole ride. */
  departure: Date;
  meeting: {
    at: Date;
    /** From the city to the place below the station, km along the ground. */
    awayKm: number;
    altitudeKm: number;
  };
}

/** Film time when the station is nearest to the city. */
export const MEETING_TIME = startOf('station') + 5;

const STEP_MS = 30_000;
const SEARCH_HOURS = 3 * 24; // the station's orbit is not known to the minute for longer
const RAD = Math.PI / 180;
const LOWEST_SUN = 10; // degrees, or the land is all shadow and haze
const BEST_SUN = 38;

/** Height of the Sun over a place, degrees. */
export function sunHeight(lat: number, lon: number, date: Date): number {
  const sun = sunPosition(date);
  const up = observerEci(lat, lon, date, 1);
  return Math.asin(dot(up, sun) / Math.hypot(...sun) / Math.hypot(...up)) / RAD;
}

export function groundDistance(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const half = (angle: number) => Math.sin((angle * RAD) / 2) ** 2;
  const h = half(a.lat - b.lat) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * half(a.lon - b.lon);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** How far from ideal a meeting is: a near station, a Sun that is neither low nor overhead, and soon. */
const drawback = (awayKm: number, sun: number, hours: number): number =>
  awayKm / 350 + Math.abs(sun - BEST_SUN) / 16 + Math.max(0, LOWEST_SUN - sun) / 1.7 + hours / 120;

type StationAt = (date: Date) => Pick<SatellitePosition, 'latitude' | 'longitude' | 'altitude'> | null;

/** Null if the station's orbit is not known. */
export function planRide(city: RideCity, from: Date, stationAt: StationAt): RidePlan | null {
  let best: { meeting: RidePlan['meeting']; cost: number } | null = null;
  // The film starts before the meeting, and must not start in the past
  const first = from.getTime() + MEETING_TIME * 1000;
  let last = Infinity;
  let isComing = false;
  for (let ms = first; ms < first + SEARCH_HOURS * 3_600_000; ms += STEP_MS) {
    const at = new Date(ms);
    const station = stationAt(at);
    if (!station) return null;
    const awayKm = groundDistance(city, { lat: station.latitude, lon: station.longitude });
    // Only the nearest point of each pass counts
    const wasNearest = isComing && awayKm > last;
    isComing = awayKm < last;
    if (wasNearest) {
      const meeting = { at: new Date(ms - STEP_MS), awayKm: last, altitudeKm: station.altitude };
      const cost = drawback(last, sunHeight(city.lat, city.lon, meeting.at), (ms - first) / 3_600_000);
      if (!best || cost < best.cost) best = { meeting, cost };
    }
    last = awayKm;
  }
  if (!best) return null;
  return { city, departure: new Date(best.meeting.at.getTime() - MEETING_TIME * 1000), meeting: best.meeting };
}
