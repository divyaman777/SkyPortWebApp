/** Newer orbits than those that came with the page, for the case that it has not been built for a while. */

import type { OrbitLines } from './shapes';

/** Published next to the catalogue by update-catalog.yml. */
const STATIONS_URL = process.env.NEXT_PUBLIC_CATALOG_URL?.replace('catalog.json', 'stations.json');
const PATIENCE_MS = 8000;

const isOrbit = (row: unknown): row is OrbitLines[number] =>
  Array.isArray(row) && typeof row[0] === 'number' && [row[1], row[2]].every(line => typeof line === 'string' && line.length === 69);

/** Null if there are none to be had. */
export async function loadFreshOrbits(): Promise<OrbitLines | null> {
  if (!STATIONS_URL) return null;
  try {
    const response = await fetch(STATIONS_URL, { signal: AbortSignal.timeout(PATIENCE_MS) });
    const { orbits } = await response.json();
    return Array.isArray(orbits) && orbits.length > 0 && orbits.every(isOrbit) ? orbits : null;
  } catch {
    return null; // the page's own orbits must do
  }
}
