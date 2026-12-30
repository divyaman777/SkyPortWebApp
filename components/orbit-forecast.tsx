'use client';

/** Sunlight, the next pass over the user, and how fresh the orbit data is. */

import { useMemo } from 'react';
import { useObserver } from '@/lib/observer-location';
import type { Satellite } from '@/lib/satellite-data';
import { forecastEclipse, getTLE, predictNextPass } from '@/lib/satellite-engine';
import { getSimDate } from '@/lib/sim-clock';

const MINUTE_MS = 60000;
const PASS_REFRESH_MS = 10 * MINUTE_MS;
/** Above this, satellites barely rise or set, so "next pass" means little. */
const MAX_PASS_ALTITUDE_KM = 20000;

function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / MINUTE_MS));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours} h ${minutes % 60} min` : `${Math.round(hours / 24)} days`;
}

interface ForecastRow { label: string; value: string; color?: string }

function usePassText(satellite: Satellite, now: Date): string | null {
  const observer = useObserver();
  const isTooHigh = satellite.altitude > MAX_PASS_ALTITUDE_KM;
  const timeSlot = Math.floor(now.getTime() / PASS_REFRESH_MS);
  const orbit = getTLE(satellite.noradId)?.line1; // may arrive, or be replaced by a newer one, while this is open
  const pass = useMemo(
    () => (observer && !isTooHigh
      ? predictNextPass(satellite.noradId, observer.lat, observer.lon, now)
      : null),
    [satellite.noradId, orbit, observer, isTooHigh, timeSlot],
  );
  if (!observer || satellite.special === 'MOON') return null;
  if (satellite.inView) return 'above your horizon now';
  if (!pass) return isTooHigh ? 'below your horizon' : 'none in the next 24 hours';
  return `in ${formatDuration(pass.start.getTime() - now.getTime())}, up to ${Math.round(pass.maxElevation)}°`;
}

/** Its user is rendered every second, so this follows the simulation clock. */
export function useOrbitForecast(satellite: Satellite): ForecastRow[] {
  const now = getSimDate();
  const eclipse = satellite.special === 'MOON' ? null : forecastEclipse(satellite, now);
  const passText = usePassText(satellite, now);
  const tle = getTLE(satellite.noradId);
  const isLit = eclipse !== null && eclipse.sunlit > 0.5;
  const untilChange = eclipse?.nextChange && formatDuration(eclipse.nextChange.getTime() - now.getTime());

  const sunlight = isLit
    ? `in sunlight${untilChange ? `, shadow in ${untilChange}` : ''}`
    : `in Earth's shadow${untilChange ? `, sunrise in ${untilChange}` : ''}`;
  return [
    ...(eclipse ? [{ label: 'SUNLIGHT', value: sunlight, color: isLit ? 'text-[#FFB300]' : 'text-[#7FB0FF]' }] : []),
    ...(passText ? [{ label: 'OVER_YOU', value: passText }] : []),
    ...(tle ? [{ label: 'ORBIT_DATA', value: `${formatDuration(Math.abs(Date.now() - tle.epoch.getTime()))} old` }] : []),
  ];
}

export function OrbitForecast({ satellite }: { satellite: Satellite }) {
  return useOrbitForecast(satellite).map(({ label, value, color = 'text-foreground' }) => (
    <div key={label} className="flex justify-between gap-3">
      <span className="text-muted-foreground whitespace-nowrap">{label}:</span>
      <span className={`${color} text-right`}>{value}</span>
    </div>
  ));
}
