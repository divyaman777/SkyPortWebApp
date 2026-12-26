/** The names a shared link uses in the address. Apart from share-link.ts, which knows every satellite and place. */

import type { World } from './world-store';

export type PlaceWorld = Exclude<World, 'earth'>;

/** The parameter that names a place in each world. */
export const PLACE_PARAMS: Record<PlaceWorld, string> = { solar: 'world', site: 'site', landing: 'landing' };
export const SHARED_VIEW_PARAMS = ['sat', 'view', 'sim', 't', ...Object.values(PLACE_PARAMS)];
