/** Everywhere the search box can lead besides satellites. */

import type { SearchPlace } from '@/components/search-box';
import { visitLanding } from './landing/landing-store';
import { LANDING_PLACES } from './landing/places';
import { BODIES, getBody, LANDED, type BodyKind, type SolarBody } from './solar/bodies';
import { DEEP_SKY, DEEP_SKY_KINDS } from './solar/deep-sky';
import { viewDeepSky, visitBody } from './solar/solar-store';
import { PLACES, SITE_KINDS } from './sites/places';
import { visitSite } from './sites/site-store';
import { openWorld } from './world-store';

const KIND_LABELS: Record<BodyKind, string> = {
  star: 'Star', planet: 'Planet', dwarf: 'Dwarf planet', moon: 'Moon', asteroid: 'Asteroid', comet: 'Comet', interstellar: 'Interstellar visitor', craft: 'Spacecraft', landed: 'On the ground',
};

const worldName = (id: string) => (id === 'moon' ? 'the Moon' : getBody(id)!.name);

function describe({ kind, inOrbit, parent }: SolarBody): string {
  if (kind === 'landed') return `Spacecraft on ${worldName(parent!)}`;
  if (inOrbit) return `Spacecraft, at ${worldName(inOrbit.world)}`;
  return `${KIND_LABELS[kind]}, solar system`;
}

const WORLDS: SearchPlace[] = [...BODIES, ...LANDED].map(body => ({
  id: `world-${body.id}`, name: body.name, kind: describe(body), color: body.color,
  open: () => {
    openWorld('solar');
    visitBody(body.id);
  },
}));

const GROUND_SITES: SearchPlace[] = PLACES.flatMap(({ country, sites }) => sites.map(({ id, name, kind, keywords }) => ({
  id: `site-${id}`, name, kind: `${SITE_KINDS[kind].one}, on Earth`, color: SITE_KINDS[kind].color, keywords: `${keywords} ${country}`,
  open: () => {
    visitSite(id);
    openWorld('site');
  },
})));

const DEEP_SKY_PLACES: SearchPlace[] = DEEP_SKY.map(({ id, name, catalogue, kind, constellation }) => ({
  id: `sky-${id}`, name, kind: `${DEEP_SKY_KINDS[kind].name}, deep sky`, color: DEEP_SKY_KINDS[kind].color, keywords: `${catalogue} ${constellation}`,
  open: () => {
    openWorld('solar');
    viewDeepSky(id);
  },
}));

const LANDINGS: SearchPlace[] = LANDING_PLACES.map(({ id, name, world }) => ({
  id: `landing-${id}`, name, kind: `Stand on the ground of ${worldName(world)}`, color: '#7dffb0', keywords: 'landing surface',
  open: () => {
    visitLanding(id);
    openWorld('landing');
  },
}));

export const SEARCH_PLACES: SearchPlace[] = [...WORLDS, ...LANDINGS, ...DEEP_SKY_PLACES, ...GROUND_SITES];
