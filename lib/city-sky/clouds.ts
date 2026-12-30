/** How cloudy it will be over a city, hour by hour (open-meteo.com). Asked for by its coordinates, never the visitor's own. */

import type { Place } from '../tonight/evening';

const HOUR_S = 3600;
const PATIENCE_MS = 8000;
const RELIABLE_DAYS = 5;

/** Share of the sky that is covered, in percent, for an hour. */
export type CloudHours = Map<number, number>;

export async function loadClouds({ lat, lon }: Place): Promise<CloudHours> {
  const query = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), hourly: 'cloud_cover', timeformat: 'unixtime', forecast_days: String(RELIABLE_DAYS),
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: AbortSignal.timeout(PATIENCE_MS) });
  if (!response.ok) throw new Error(`The cloud forecast answered ${response.status}`);
  const { hourly }: { hourly: { time: number[]; cloud_cover: (number | null)[] } } = await response.json();
  return new Map(hourly.time.flatMap((time, k) => (hourly.cloud_cover[k] === null ? [] : [[time / HOUR_S, hourly.cloud_cover[k]] as [number, number]])));
}

export type CloudNote = 'clear' | 'some' | 'cloudy';

/** Null for days that nobody can tell yet. */
export function cloudsAt(clouds: CloudHours, at: Date): CloudNote | null {
  const cover = clouds.get(Math.round(at.getTime() / 1000 / HOUR_S));
  if (cover === undefined) return null;
  if (cover <= 25) return 'clear';
  return cover <= 65 ? 'some' : 'cloudy';
}
