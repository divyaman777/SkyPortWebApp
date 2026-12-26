/** Decides when there are enough orbits to open the Earth view. */

import { loadCatalog } from './catalog';
import { initializeTLEs } from './satellite-engine';

/** CelesTrak usually answers within a second. */
export const PATIENCE_MS = 3000;

/**
 * Waits for the newest orbits of the main satellites, but not for long: CelesTrak
 * can be out of reach for a whole network. The catalogue has the same satellites,
 * with orbits that are some hours older, and lends them until the newest arrive.
 */
export async function loadFirstOrbits(): Promise<void> {
  const catalogue = loadCatalog(); // needed in any case, so it need not wait
  const newest = initializeTLEs().catch(err => console.error('[SKYPORT] Initialization failed:', err));
  await Promise.race([newest, new Promise(resolve => setTimeout(resolve, PATIENCE_MS))]);
  await Promise.race([newest, catalogue]);
}
