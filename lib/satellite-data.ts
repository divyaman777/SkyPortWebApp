export type SatelliteCategory =
  | 'WEATHER_SAT'
  | 'SPACE_STATION'
  | 'AMATEUR_RADIO'
  | 'EARTH_OBS'
  | 'GPS_GNSS'
  | 'COMMS'
  | 'OTHER';

export interface Satellite {
  id: string;
  noradId: number;
  name: string;
  category: SatelliteCategory;
  status: 'ACTIVE' | 'INACTIVE' | 'DECAYED';
  inView: boolean;
  altitude: number; // km
  velocity: number; // km/s
  inclination: number; // degrees
  period: number; // minutes
  latitude: number;
  longitude: number;
  signals?: SatelliteSignal[];
  // Extended fields for real data
  isReal?: boolean; // true for registry satellites with TLE data
  registryId?: string; // maps to satellite-registry.ts entry
  type?: string; // e.g. "Space Station", "Weather Satellite"
  launchDate?: string;
  country?: string;
  special?: 'GEOSTATIONARY' | 'L2_POINT' | 'MOON';
  statusNote?: string;
}

export interface SatelliteSignal {
  type: 'AMATEUR_RADIO' | 'SSTV_IMAGES' | 'TELEMETRY' | 'BROADCAST';
  frequency?: string;
  mode?: string;
  status?: string;
  description?: string;
}

export const categoryColors: Record<SatelliteCategory, string> = {
  WEATHER_SAT: '#FFB300',
  SPACE_STATION: '#00FF41',
  AMATEUR_RADIO: '#00D4FF',
  EARTH_OBS: '#FF8C00',
  GPS_GNSS: '#BB86FC',
  COMMS: '#E0E0E0',
  OTHER: '#8FA3AD',
};

export const categoryLabels: Record<SatelliteCategory, string> = {
  WEATHER_SAT: 'Weather Satellites',
  SPACE_STATION: 'Space Stations',
  AMATEUR_RADIO: 'Amateur Radio / CubeSats',
  EARTH_OBS: 'Earth Observation',
  GPS_GNSS: 'GPS / GNSS',
  COMMS: 'Communications',
  OTHER: 'Science / Other',
};

/** Everyday names that differ from the catalogue ones: JWST, ISS, HST. */
export const matchesAlias = (satellite: Satellite, query: string): boolean =>
  satellite.registryId?.startsWith(query.toLowerCase()) ?? false;

export function getCategoryCounts(satellites: Satellite[]): Record<SatelliteCategory, number> {
  return satellites.reduce((acc, sat) => {
    acc[sat.category] = (acc[sat.category] || 0) + 1;
    return acc;
  }, {} as Record<SatelliteCategory, number>);
}
