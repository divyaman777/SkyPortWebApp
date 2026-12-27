/**
 * home-city.ts
 *
 * Where a ride begins: the listed city nearest to the visitor. Maps are only
 * ever asked for that city, so nobody's exact place leaves their device.
 */

import { loadCityIndex, type City } from '@/lib/cities';
import { getObserver, getObserverLocation } from '@/lib/observer-location';

const PATIENCE_MS = 2500;

/** "Asia/Kolkata" is named after a city in that zone. */
const cityOfTimeZone = (zone: string): string => (zone.split('/').at(-1) ?? '').replaceAll('_', ' ');

const soon = <T>(promise: Promise<T>): Promise<T | null> =>
  Promise.race([promise, new Promise<null>(resolve => setTimeout(() => resolve(null), PATIENCE_MS))]);

/** Null if the city list did not load. */
export async function findHomeCity(): Promise<City | null> {
  const [index] = await Promise.all([loadCityIndex(), getObserver() ? null : soon(getObserverLocation())]);
  if (!index) return null;
  const observer = getObserver();
  if (observer) return index.nearest(observer.lat, observer.lon);
  const zoneCity = cityOfTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
  return index.search(zoneCity, 1)[0] ?? index.search('London', 1)[0] ?? null;
}
