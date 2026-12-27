/** Puts together what the pictures of tonight's sky need: orbits, stars, and which subjects there are. */

import { loadCatalog } from '../catalog';
import type { City } from '../cities';
import { loadFirstOrbits } from '../first-orbits';
import { getStateVector } from '../satellite-engine';
import { loadPosterFont } from '../share/formats';
import { dealCards, type Card, type StarDistance } from './cards';
import { gatherCrowd } from './crowd';
import { Dice } from '../dice';
import { darkHours, type Evening, type Place } from './evening';
import { loadSkyThings, loadStarDistances, type SkyThings } from './sky-things';
import { writeEvening, type EveningWords } from './words';

export interface Tonight {
  place: Place;
  city: City;
  cards: Card[];
  things: SkyThings;
  distances: StarDistance[];
  font: string;
  now: Date;
}

/** What is on a picture, and how it is told. */
export interface Post {
  evening: Evening;
  /** Decides the view and the facts. The same number always gives the same picture. */
  seed: number;
  showsCity: boolean;
  /** Words of the visitor's own. */
  own: string;
}

const ISS = { noradId: 25544 };

/**
 * @param place where the visitor is, which stays on the device
 * @param city the listed city nearest to it: maps are only asked for that one
 */
export async function prepareTonight(place: Place, city: City, now: Date, seed: number): Promise<Tonight> {
  const orbits = getStateVector(ISS, now) ? null : loadFirstOrbits(); // without them there are still the planets
  const [things, distances, font] = await Promise.all([loadSkyThings(), loadStarDistances(), loadPosterFont(), orbits]);
  return { place, city, cards: dealCards(place, now, things, new Dice(seed)), things, distances, font, now };
}

/** Takes the whole catalogue, so it may come later than the rest. Null without it. */
export async function prepareCrowd({ place, now }: Pick<Tonight, 'place' | 'now'>): Promise<Card | null> {
  const catalog = await loadCatalog();
  if (!catalog) return null;
  const { evening, deepest } = darkHours(place, now);
  const crowd = await gatherCrowd(place, evening[0] ?? deepest.at, catalog);
  return { id: 'crowd', label: 'All satellites', evening: crowd, weight: 3 };
}

export const wordsFor = ({ city, now }: Tonight, { evening, seed, showsCity, own }: Post): EveningWords =>
  writeEvening(evening, { city: showsCity ? city.name : null, zone: city.timeZone, now, seed, own });
