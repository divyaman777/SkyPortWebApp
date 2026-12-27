/** Everything about one place, as scripts/build-sites.mjs wrote it, and its ground. */

import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import type { FixedAntennaSpec } from '@/components/sites/models/antennas/fixed-antennas';
import type { DishSpec } from '@/components/sites/models/dish';
import type { EnclosureSpec } from '@/components/sites/models/enclosure';
import type { StructureSpec } from '@/components/sites/models/structures';
import { load, remembered } from '@/lib/remembered-fetch';
import { loadCloseGround, type CloseGround, type Mapped } from './closeup';
import type { SiteEntry } from './places';
import { Terrain, type GroundNotes } from './terrain';

export type LandmarkName = 'fast' | 'lovell' | 'green-bank' | 'chime' | 'ratan-600';
export type ModelSpec =
  | ({ type: 'dish' } & DishSpec)
  | ({ type: 'enclosure' } & EnclosureSpec)
  | ({ type: 'structure' } & StructureSpec)
  | ({ type: 'fixed-antenna' } & FixedAntennaSpec)
  | { type: 'landmark'; name: LandmarkName };

/** Metres east and north of the place's origin. */
export type Offset = [east: number, north: number];

export interface SiteModel {
  name: string;
  /** Index into the site's hardware, if it is described there. */
  hardware?: number;
  spec: ModelSpec;
  positions: Offset[];
  /** Where to read the height of the ground, for something that spans a trench. */
  groundAt?: Offset;
  /** Degrees, counter-clockwise from east. */
  turn?: number;
  /** Who mapped its position. */
  source?: string;
}

export interface Hardware {
  name: string;
  type: string;
  count: number | null;
  dims: Record<string, number | null>;
  look: string | null;
  at?: Offset;
}

export interface SiteDetails extends SiteEntry {
  operator: string;
  country: string;
  town: string;
  elevationM: number | null;
  since: string | null;
  summary: string;
  at: Offset;
  /** Said where the scene is not what stands there today. */
  shownAs?: string;
  /** Who measured the 512 m around it with a laser, and when. */
  scan?: { by: string; year: string };
  /** What of the 512 m around it is drawn from a map, because nobody has measured it. */
  mapped?: Mapped;
  facts: { label: string; value: string; source: string }[];
  hardware: Hardware[];
  models: SiteModel[];
  sources: string[];
  /** Gravitational-wave detectors only; directions in degrees clockwise from north. */
  arms?: { lengthM: number; azimuths: number[]; isUnderground?: true };
  /** Launch pads only. */
  rockets?: string[];
  history?: string[];
  launchLibraryPadIds?: number[];
}

export interface PlaceDetails {
  id: string;
  lat: number;
  lon: number;
  elevationM: number | null;
  country: string;
  ground: GroundNotes;
  /** Sites with surroundings of their own: measured by laser, or drawn from a map. */
  closeups?: string[];
  sites: SiteDetails[];
}

export interface RocketStage {
  name: string;
  engines: string;
  engineCount: number | null;
  propellants: string;
  lengthM: number | null;
  diameterM: number | null;
}
export interface Rocket {
  id: string;
  name: string;
  maker: string;
  country: string;
  status: string;
  firstFlight: string | null;
  dims: { heightM: number | null };
  stages: RocketStage[];
  massAtLiftoffT: number | null;
  thrustAtLiftoffKN: number | null;
  payloadLeoKg: number | null;
  look: string | null;
  sources: string[];
}

export interface LoadedPlace {
  details: PlaceDetails;
  terrain: Terrain;
}

export const loadPlace = remembered(async (placeId): Promise<LoadedPlace> => {
  const [details, heights] = await Promise.all([
    load(`/data/sites/${placeId}.json`).then(response => response.json() as Promise<PlaceDetails>),
    load(`/data/sites/${placeId}.heights`).then(response => response.arrayBuffer()),
  ]);
  const closeups = await Promise.all((details.closeups ?? []).map(siteId => loadCloseGround(siteId).catch(error => {
    console.warn('[SKYPORT] Measured ground unavailable:', error);
    return null;
  })));
  const measured = closeups.filter((ground): ground is CloseGround => ground !== null);
  return { details, terrain: new Terrain(details.ground, gunzipSync(new Uint8Array(heights)), measured) };
});

const loadRocketList = remembered(async url => {
  const rockets = await load(url).then(response => response.json() as Promise<Rocket[]>);
  return new Map(rockets.map(rocket => [rocket.id, rocket]));
});
export const loadRockets = (): Promise<Map<string, Rocket>> => loadRocketList('/data/sites/rockets.json');
