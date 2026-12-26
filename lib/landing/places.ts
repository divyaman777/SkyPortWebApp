/** Landing places on other worlds whose measured ground one can stand on. Everything else about them loads on arrival. */

import places from './places.json';

export interface LandingPlace {
  id: string;
  name: string;
  world: 'moon' | 'mars';
  /** Ids of what landed here (lib/solar/bodies.ts), the main one first. */
  craft: string[];
}

export const LANDING_PLACES = places as LandingPlace[];

const placeById = new Map(LANDING_PLACES.map(place => [place.id, place]));
const placeByCraft = new Map(LANDING_PLACES.flatMap(place => place.craft.map(id => [id, place] as const)));
export const getLandingPlace = (id: string): LandingPlace | undefined => placeById.get(id);
export const landingPlaceOf = (craftId: string): LandingPlace | undefined => placeByCraft.get(craftId);
