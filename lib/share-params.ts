/** The names a shared link uses in the address. Apart from share-link.ts, which knows every satellite and place. */

import type { World } from './world-store';

export type PlaceWorld = Exclude<World, 'earth' | 'ride' | 'starship' | 'point'>;

/** The parameter that names a place in each world. */
export const PLACE_PARAMS: Record<PlaceWorld, string> = { solar: 'world', site: 'site', landing: 'landing' };
/** Opens something that lies over the globe: the ride to space, the picture of tonight's sky, the flight of Starship, or the sky finder. */
export const FEATURE_PARAM = 'open';
export const FEATURES = ['ride', 'tonight', 'starship', 'point'] as const;
export type Feature = (typeof FEATURES)[number];
export const SHARED_VIEW_PARAMS = [FEATURE_PARAM, 'sat', 'view', 'sim', 't', ...Object.values(PLACE_PARAMS)];
