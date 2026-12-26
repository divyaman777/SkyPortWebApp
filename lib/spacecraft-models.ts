/**
 * spacecraft-models.ts
 *
 * Which 3D model stands for which satellite. The files in public/models/ come
 * from scripts/build-models.mjs. Most satellites have no public model, so they
 * get a typical one of their kind, and the panel says so.
 */

import type { AttitudeMode } from './attitude';
import { launchYear } from './catalog';
import type { Satellite, SatelliteCategory } from './satellite-data';
import { REGISTRY_MAP } from './satellite-registry';

/** How closely a model resembles the satellite it stands for. */
export type ModelMatch =
  | 'exact' // this very design
  | 'sister' // the model is of a near-identical twin
  | 'typical'; // the usual shape of such a satellite

export interface SpacecraftModel {
  /** File name in public/models/, without the extension. */
  file: string;
  match: ModelMatch;
  attitude: AttitudeMode;
  /** Longest side in the globe view, scene units: far larger than life. */
  span: number;
  /** Always on the globe, so there is a light version for seeing it from afar. */
  isOnGlobe: boolean;
  /** Whose model it is. */
  maker: 'NASA' | 'SKYPORT';
}

const DEFAULT_SPAN = 0.2;
const SPANS: Record<string, number> = {
  iss: 0.54, tiangong: 0.4, hubble: 0.27, jwst: 0.3, goes: 0.3, landsat: 0.24, poes: 0.2, cubesat: 0.1, cubesat3u: 0.1,
};
const HANDMADE = new Set(['tiangong', 'starlink', 'starlink-v1', 'navigation', 'smallcomms', 'imager', 'orion']);

const REGISTRY_FILES: Record<string, string> = {
  iss: 'iss', tiangong: 'tiangong', hubble: 'hubble', jwst: 'jwst', 'goes-19': 'goes', 'goes-18': 'goes',
  'noaa-19': 'poes', 'landsat-9': 'landsat', 'ao-91': 'cubesat',
};

/** Unless it is the very design. */
const REGISTRY_MATCHES: Record<string, ModelMatch> = {
  'landsat-9': 'sister', // Landsat 8
  'ao-91': 'typical', // a 1U CubeSat, but not this one
};

/** NASA's models of these are of the previous satellite in the series. */
const SISTER_FILES = new Set(['jason', 'jpss', 'grace']);

/** Catalogue satellites whose own design we have, by name. */
const BY_NAME: [pattern: RegExp, file: string, attitude?: AttitudeMode][] = [
  [/^(ISS \(|POISK)/, 'iss'],
  [/^CSS \(/, 'tiangong'],
  [/^GOES 1[6-9]/, 'goes'],
  [/^LANDSAT [89]/, 'landsat'],
  [/^TDRS (8|9|1\d)/, 'tdrs'],
  [/^AQUA$/, 'aqua'],
  [/^AURA$/, 'aura'],
  [/^GPM-CORE/, 'gpm'],
  [/^ICESAT-2/, 'icesat2'],
  [/^SENTINEL-6/, 'sentinel6'],
  [/^JASON-3/, 'jason'],
  [/^NOAA 2[01]/, 'jpss'],
  [/^GRACE-FO/, 'grace'],
  [/^CYGFM/, 'cygnss'],
  [/GLAST/, 'fermi'],
  [/^CXO$/, 'chandra', 'star-pointing'],
  [/^SDO$/, 'sdo', 'sun-pointing'],
  [/^HINODE/, 'hinode', 'sun-pointing'],
  [/^MMS \d/, 'mms', 'spinning'],
  [/^THEMIS/, 'themis', 'spinning'],
];

/** Navigation satellites that CelesTrak's groups file under something else. */
const NAVIGATION = /^(NAVSTAR|BEIDOU|QZS-)/;

/** Crew and cargo ships: a capsule with solar wings is far closer than a CubeSat. */
const STATION_SHIPS = /^(SOYUZ|PROGRESS|SHENZHOU|TIANZHOU|CREW DRAGON|DRAGON|CYGNUS|HTV|STARLINER)\b/;

/** First launch of the larger two-winged Starlinks (V2 Mini). */
const STARLINK_V2_YEAR = 2023;
const GEO_MIN_ALTITUDE_KM = 30000;

function typicalFile(category: SatelliteCategory, altitudeKm: number): string {
  const isHigh = altitudeKm > GEO_MIN_ALTITUDE_KM;
  switch (category) {
    case 'COMMS': return isHigh ? 'geocomms' : 'smallcomms';
    case 'GPS_GNSS': return 'navigation';
    case 'WEATHER_SAT': return isHigh ? 'goes' : 'poes';
    case 'EARTH_OBS': return 'imager';
    default: return isHigh ? 'geocomms' : 'cubesat3u';
  }
}

export function getSpacecraftModel(satellite: Satellite): SpacecraftModel {
  const describe = (file: string, match: ModelMatch, attitude: AttitudeMode = 'earth-pointing'): SpacecraftModel => ({
    file, match, attitude, span: SPANS[file] ?? DEFAULT_SPAN, isOnGlobe: (satellite.registryId ?? '') in REGISTRY_FILES,
    maker: HANDMADE.has(file) ? 'SKYPORT' : 'NASA',
  });

  const registryId = satellite.registryId ?? '';
  if (registryId in REGISTRY_FILES) {
    const attitude = REGISTRY_MAP.get(registryId)?.attitude;
    return describe(REGISTRY_FILES[registryId], REGISTRY_MATCHES[registryId] ?? 'exact', attitude);
  }
  if (satellite.name.startsWith('STARLINK')) {
    return describe((launchYear(satellite.noradId) ?? STARLINK_V2_YEAR) >= STARLINK_V2_YEAR ? 'starlink' : 'starlink-v1', 'exact');
  }
  if (NAVIGATION.test(satellite.name)) return describe('navigation', 'typical');
  if (STATION_SHIPS.test(satellite.name)) return describe('orion', 'typical');
  const own = BY_NAME.find(([pattern]) => pattern.test(satellite.name));
  if (own) return describe(own[1], SISTER_FILES.has(own[1]) ? 'sister' : 'exact', own[2]);
  return describe(typicalFile(satellite.category, satellite.altitude), 'typical');
}
