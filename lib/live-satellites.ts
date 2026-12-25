/**
 * live-satellites.ts
 *
 * The app-level Satellite objects behind the panels, kept in step with the
 * same clock and engine the 3D scene uses.
 */

import type { ObserverLocation } from './observer-location';
import { isSatelliteInView } from './observer-location';
import type { Satellite } from './satellite-data';
import { computeMoonPosition, computeSatellitePosition, getJWSTPosition, getStateVector } from './satellite-engine';
import { EARTH_RADIUS_KM } from './space-scale';
import { SATELLITE_REGISTRY, type SatelliteRegistryEntry } from './satellite-registry';

const MOON_PERIOD_MINUTES = 27.3217 * 1440;

function fromRegistry(entry: SatelliteRegistryEntry): Satellite {
  return {
    id: entry.id,
    noradId: entry.noradId,
    name: entry.name,
    category: entry.category,
    status: entry.status ?? 'ACTIVE',
    statusNote: entry.statusNote,
    inView: false,
    altitude: entry.nominalAltitude,
    velocity: 0,
    inclination: 0,
    period: 0,
    latitude: 0,
    longitude: 0,
    signals: entry.signals,
    isReal: false,
    registryId: entry.id,
    type: entry.type,
    launchDate: entry.launchDate,
    country: entry.country,
    special: entry.special,
  };
}

/** Everything in the registry, the Moon included, before positions are known. */
export const createRegistrySatellites = (): Satellite[] => SATELLITE_REGISTRY.map(fromRegistry);

function livePosition(satellite: Satellite, date: Date): Partial<Satellite> | null {
  if (satellite.special === 'MOON') {
    const { latitude, longitude, distance } = computeMoonPosition(date);
    const speed = Math.hypot(...getStateVector(satellite, date)!.v);
    return { latitude, longitude, altitude: distance - EARTH_RADIUS_KM, velocity: speed, period: MOON_PERIOD_MINUTES };
  }
  const position = satellite.special === 'L2_POINT'
    ? getJWSTPosition(date)
    : computeSatellitePosition(satellite.noradId, date);
  if (!position) return null;
  const { latitude, longitude, altitude, velocity, inclination, period } = position;
  return { latitude, longitude, altitude, velocity, inclination, period };
}

/** The satellite as it is at `date`; unchanged if its orbit is unknown. */
export function withLivePosition(satellite: Satellite, date: Date, observer: ObserverLocation | null): Satellite {
  const position = livePosition(satellite, date);
  if (!position) return satellite;
  const updated = { ...satellite, ...position, isReal: true };
  return {
    ...updated,
    inView: observer !== null &&
      isSatelliteInView(observer.lat, observer.lon, updated.latitude, updated.longitude, updated.altitude),
  };
}
