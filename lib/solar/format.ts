/** Numbers in words that people use. */

import { AU_KM } from './ephemeris';

const LIGHT_KM_S = 299792.458;

const grouped = (value: number, digits = 0): string => value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function formatKm(km: number): string {
  if (km < 1) return `${grouped(km * 1000)} m`;
  if (km < 100) return `${grouped(km, 1)} km`;
  if (km < 1e6) return `${grouped(Number(km.toPrecision(6)))} km`;
  if (km < 1e9) return `${grouped(km / 1e6, km < 1e8 ? 2 : 1)} million km`;
  return `${grouped(km / 1e9, 3)} billion km`;
}

export const formatAu = (km: number): string => `${grouped(km / AU_KM, km < 10 * AU_KM ? 3 : 2)} AU`;

export function formatLightTime(km: number): string {
  const seconds = km / LIGHT_KM_S;
  if (seconds < 60) return `${grouped(seconds, 1)} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
  return `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`;
}

export function formatDays(days: number): string {
  const total = Math.abs(days);
  if (total < 2) return `${grouped(total * 24, 2)} hours`;
  if (total < 800) return `${grouped(total, total < 100 ? 2 : 0)} days`;
  const years = total / 365.25;
  return `${grouped(years, years < 100 ? 1 : 0)} years`;
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function formatMass(kg: number): string {
  const [digits, power] = kg.toExponential(2).split('e');
  return `${digits} × 10${[...String(Number(power))].map(digit => SUPERSCRIPTS[Number(digit)]).join('')} kg`;
}

export const formatLightYears = (lightYears: number): string =>
  lightYears < 1e6 ? `${grouped(lightYears)} light-years` : `${grouped(lightYears / 1e6, 1)} million light-years`;

const FULL_MOON_ARCMIN = 31; // on average

/** "1.1°, 2.2 × the full Moon" */
export function formatSkyWidth(arcminutes: number): string {
  const moons = arcminutes / FULL_MOON_ARCMIN;
  const angle = arcminutes < 60 ? `${grouped(arcminutes, arcminutes < 10 ? 1 : 0)} arcminutes` : `${grouped(arcminutes / 60, 1)}°`;
  return `${angle}, ${grouped(moons, moons < 0.2 ? 2 : 1)} × the full Moon`;
}

export const formatNumber = grouped;

/** "20 July 1969", from an ISO date; "July 1969" and "1969" where that is all that is known. */
export function formatDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split('-');
  return new Date(iso.slice(0, 10)).toLocaleDateString('en-GB', { ...(day && { day: 'numeric' }), ...(month && { month: 'long' }), year: 'numeric', timeZone: 'UTC' });
}

export const formatKilograms = (kg: number): string => (kg < 10000 ? `${grouped(kg, kg < 10 ? 1 : 0)} kg` : `${grouped(kg / 1000, 1)} tonnes`);

/** "0.6742° N, 23.4731° E" */
export const formatCoordinates = (lat: number, lon: number): string =>
  `${grouped(Math.abs(lat), 4)}° ${lat < 0 ? 'S' : 'N'}, ${grouped(Math.abs(lon), 4)}° ${lon < 0 ? 'W' : 'E'}`;
