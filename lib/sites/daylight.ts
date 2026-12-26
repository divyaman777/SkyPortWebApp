/** Where the Sun stands at a site, and which moment to show when it is dark there. */

import * as Astronomy from 'astronomy-engine';

export interface SunPlace { azimuth: number; altitude: number }

/** Degrees: azimuth clockwise from north, altitude above the horizon as the air bends it. */
export function sunAt(date: Date, lat: number, lon: number): SunPlace {
  const observer = new Astronomy.Observer(lat, lon, 0);
  const { ra, dec } = Astronomy.Equator(Astronomy.Body.Sun, date, observer, true, true);
  const { azimuth, altitude } = Astronomy.Horizon(date, observer, ra, dec, 'normal');
  return { azimuth, altitude };
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const STEP_MINUTES = 10;
const DAYLIGHT_ALTITUDE = 4;
const PLEASANT_ALTITUDE = 38;

export const isDaylight = (date: Date, lat: number, lon: number): boolean => sunAt(date, lat, lon).altitude > DAYLIGHT_ALTITUDE;

/** The morning of `day`, once the Sun is high enough to light everything but still throws shadows. */
function morningOf(day: Date, lat: number, lon: number): Date | null {
  const localNoon = Math.floor(day.getTime() / DAY_MS) * DAY_MS + DAY_MS / 2 - (lon / 360) * DAY_MS;
  const highest = sunAt(new Date(localNoon), lat, lon).altitude;
  if (highest <= DAYLIGHT_ALTITUDE) return null;
  const wanted = Math.min(PLEASANT_ALTITUDE, highest * 0.8);
  for (let minutes = 12 * 60; minutes > 0; minutes -= STEP_MINUTES) {
    const date = new Date(localNoon - minutes * MINUTE_MS);
    if (sunAt(date, lat, lon).altitude >= wanted && minutes < 9 * 60) return date;
  }
  return new Date(localNoon);
}

export interface Daylight {
  date: Date;
  /** False in the polar night, when the light is borrowed from midsummer. */
  isToday: boolean;
}

export function daylightAt(now: Date, lat: number, lon: number): Daylight {
  const today = morningOf(now, lat, lon);
  if (today) return { date: today, isToday: true };
  const midsummer = new Date(Date.UTC(now.getUTCFullYear(), lat > 0 ? 5 : 11, 21, 12));
  return { date: morningOf(midsummer, lat, lon) ?? midsummer, isToday: false };
}
