/**
 * catalog.ts
 *
 * Every active satellite (~17,000) beyond the hand-modelled registry ones.
 * A scheduled GitHub Action republishes the orbits twice a day; the copy
 * bundled with the site is the fallback.
 */

import { useSyncExternalStore } from 'react';
import { noradIdOf } from './norad-id.mjs';
import type { Satellite, SatelliteCategory } from './satellite-data';
import { computeSatellitePosition, getTLE, registerTLE } from './satellite-engine';
import { REGISTRY_BY_NORAD } from './satellite-registry';
import { getSimDate } from './sim-clock';

export interface CatalogEntry {
  noradId: number;
  name: string;
  category: SatelliteCategory;
  line1: string;
  line2: string;
}

export interface Catalog {
  generatedAt: Date;
  entries: CatalogEntry[];
}

/** Orbit data this far from the clock says nothing about real positions. */
const MAX_AGE_MS = 14 * 86400000;
export const isCatalogUsable = (from: Catalog, atMs: number): boolean =>
  Math.abs(atMs - from.generatedAt.getTime()) < MAX_AGE_MS;

/** Set by the deploy workflow; unset in development. */
const LIVE_URL = process.env.NEXT_PUBLIC_CATALOG_URL;
const BUNDLED_URL = '/data/catalog.json';
const LIVE_TIMEOUT_MS = 10000;

interface CatalogFile {
  generatedAt: string;
  sats: [string, SatelliteCategory, string, string][];
}

let catalog: Catalog | null = null;
let loading: Promise<Catalog | null> | null = null;
const listeners = new Set<() => void>();

async function fetchFile(url: string): Promise<CatalogFile> {
  const res = await fetch(url, { signal: AbortSignal.timeout(LIVE_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchCatalog(): Promise<Catalog | null> {
  for (const url of [LIVE_URL, BUNDLED_URL]) {
    if (!url) continue;
    try {
      const file = await fetchFile(url);
      const all = file.sats.map(([name, category, line1, line2]): CatalogEntry => ({
        noradId: noradIdOf(line1), name, category, line1, line2,
      }));
      // Registry satellites have their own models; just lend them an orbit if
      // their own download failed
      const isTracked = (entry: CatalogEntry) => REGISTRY_BY_NORAD.has(entry.noradId);
      all.filter(isTracked).forEach(entry => registerTLE(entry.noradId, entry.line1, entry.line2));
      return { generatedAt: new Date(file.generatedAt), entries: all.filter(entry => !isTracked(entry)) };
    } catch (err) {
      console.warn(`[SKYPORT] Satellite catalogue not available from ${url}:`, err);
    }
  }
  return null;
}

export function loadCatalog(): Promise<Catalog | null> {
  loading ??= fetchCatalog().then(result => {
    catalog = result;
    listeners.forEach(listener => listener());
    return result;
  });
  return loading;
}

export function useCatalog(): Catalog | null {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    () => catalog,
    () => null,
  );
}

/** What a catalogue satellite is, as far as its category tells. */
export const CATEGORY_TYPES: Record<SatelliteCategory, string> = {
  WEATHER_SAT: 'Weather Satellite',
  SPACE_STATION: 'Space Station Module or Visitor',
  AMATEUR_RADIO: 'Amateur Radio Satellite',
  EARTH_OBS: 'Earth Observation Satellite',
  GPS_GNSS: 'Navigation Satellite',
  COMMS: 'Communications Satellite',
  OTHER: 'Satellite',
};

export const catalogId = (noradId: number): string => `cat-${noradId}`;
export const isCatalogSatellite = (satellite: Satellite): boolean => satellite.id.startsWith('cat-');

/** The full app-level satellite for a catalogue entry, with live values. */
export function toSatellite(entry: CatalogEntry): Satellite {
  registerTLE(entry.noradId, entry.line1, entry.line2);
  const position = computeSatellitePosition(entry.noradId, getSimDate());
  return {
    id: catalogId(entry.noradId),
    noradId: entry.noradId,
    name: entry.name,
    category: entry.category,
    status: 'ACTIVE',
    inView: false,
    altitude: position?.altitude ?? 0,
    velocity: position?.velocity ?? 0,
    inclination: position?.inclination ?? 0,
    period: position?.period ?? 0,
    latitude: position?.latitude ?? 0,
    longitude: position?.longitude ?? 0,
    isReal: position !== null,
    type: CATEGORY_TYPES[entry.category],
  };
}

/** Two-digit launch year from the international designator, e.g. 2021. */
export function launchYear(noradId: number): number | null {
  const twoDigits = parseInt(getTLE(noradId)?.line1.slice(9, 11) ?? '', 10);
  if (Number.isNaN(twoDigits)) return null;
  return twoDigits < 57 ? 2000 + twoDigits : 1900 + twoDigits;
}
