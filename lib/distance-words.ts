/** Distances, and how long light needs for them, in words. */

export const LIGHT_KM_PER_SECOND = 299_792.458;
export const KM_PER_LIGHT_YEAR = 9.4607e12;

export const count = (value: number, digits = 0): string => value.toLocaleString('en-US', { maximumFractionDigits: digits });
/** Rounded to three figures: 1,238 becomes 1,240. */
export const about = (value: number): string => count(Number(value.toPrecision(3)));

export function lightTime(km: number): string {
  const seconds = km / LIGHT_KM_PER_SECOND;
  if (seconds < 90) return `${count(seconds, seconds < 10 ? 1 : 0)} seconds`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minutes`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** "820 m", "1,240 km", "1.43 billion km", "1,344 light-years". */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 100) * 10} m`;
  if (km < 10) return `${count(km, 1)} km`;
  if (km < 1e6) return `${count(km)} km`;
  if (km < 1e9) return `${count(km / 1e6, km < 1e7 ? 1 : 0)} million km`;
  if (km < KM_PER_LIGHT_YEAR / 100) return `${count(km / 1e9, 2)} billion km`;
  const lightYears = km / KM_PER_LIGHT_YEAR;
  return `${count(lightYears, lightYears < 10 ? 1 : 0)} light-years`;
}
