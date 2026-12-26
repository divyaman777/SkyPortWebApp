/** The real space sites on Earth: which there are and where. Everything else about them loads on arrival. */

import places from './places.json';

export type SiteKind = 'launch-pad' | 'deep-space-antenna' | 'ground-station' | 'radio-telescope' | 'observatory' | 'gravitational-wave';

export interface SiteEntry {
  id: string;
  name: string;
  kind: SiteKind;
  status: string;
  lat: number;
  lon: number;
  /** Its town and its rockets, for searching. */
  keywords: string;
}

/** Neighbouring sites share one piece of ground. */
export interface Place {
  id: string;
  lat: number;
  lon: number;
  country: string;
  sites: SiteEntry[];
}

export const PLACES = places as Place[];
export const SITES: readonly SiteEntry[] = PLACES.flatMap(place => place.sites);

const placeBySite = new Map(PLACES.flatMap(place => place.sites.map(site => [site.id, place] as const)));
const siteById = new Map(SITES.map(site => [site.id, site]));
export const getSite = (id: string): SiteEntry | undefined => siteById.get(id);
export const placeOf = (siteId: string): Place | undefined => placeBySite.get(siteId);

export const SITE_KINDS: Record<SiteKind, { one: string; many: string; color: string }> = {
  'launch-pad': { one: 'Launch pad', many: 'LAUNCH PADS', color: '#ff9a4d' },
  observatory: { one: 'Observatory', many: 'OBSERVATORIES', color: '#c9a6ff' },
  'radio-telescope': { one: 'Radio telescope', many: 'RADIO TELESCOPES', color: '#5fd4ff' },
  'deep-space-antenna': { one: 'Deep-space antennas', many: 'DEEP-SPACE ANTENNAS', color: '#6dffa8' },
  'ground-station': { one: 'Satellite ground station', many: 'SATELLITE GROUND STATIONS', color: '#a7e36a' },
  'gravitational-wave': { one: 'Gravitational-wave detector', many: 'GRAVITATIONAL-WAVE DETECTORS', color: '#ff8fc7' },
};

/** Some of these no longer work, or do not work yet: their markers are dimmed. */
export const isAtWork = ({ status }: SiteEntry): boolean =>
  !/^(destroyed|retired|inactive|idle|under construction|under reconstruction|built, waiting|out of service|offline|waiting)/.test(status);
