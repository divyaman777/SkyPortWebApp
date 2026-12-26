/**
 * build-sites.mjs
 *
 * Puts the fact sheets, the models and the ground together:
 *   lib/sites/places.json          what the globe, the search box and the lists need
 *   public/data/sites/<place>.json everything about one place, loaded when somebody goes there
 *   public/data/sites/rockets.json every rocket's facts
 *
 * Run it after changing scripts/sites; the ground photos come from build-site-ground.mjs.
 *   node scripts/build-sites.mjs
 */

import { readFileSync, writeFileSync } from 'fs';
import { modelsOf } from './sites/models.mjs';
import { groupIntoPlaces, loadRockets, loadSites, offsetFrom } from './sites/places.mjs';

const project = file => new URL(`../${file}`, import.meta.url);
const save = (file, data) => writeFileSync(project(file), `${JSON.stringify(data)}\n`);

const LOCAL_REACH_M = 60_000;
const ELEVATION = 'Height above the sea'; // the panel shows elevationM under this name

/** Links people can open; each only once. */
const sourcesOf = site => [...new Set([
  ...site.facts.map(({ source }) => source), ...site.hardware.flatMap(({ sources = [] }) => sources),
])].filter(source => /^https?:\/\//.test(source ?? '')).slice(0, 8);

function detailsOf(site, place) {
  const { id, name, kind, operator, country, place: town, lat, lon, elevationM, status, since, summary, arms, rockets, history, launchLibraryPadIds } = site;
  return {
    id, name, kind, operator, country, town, lat, lon, elevationM, status, since, summary, arms, rockets, history, launchLibraryPadIds,
    at: offsetFrom(place, site).map(x => Number(x.toFixed(1))),
    facts: site.facts.filter(({ label }) => label !== ELEVATION || elevationM === null).map(({ label, value, source }) => ({ label, value, source })),
    hardware: site.hardware.map(item => ({
      name: item.name, type: item.type, count: item.count, dims: item.dims, look: item.look,
      ...(item.lat != null && { at: offsetFrom(place, item).map(x => Number(x.toFixed(1))) }),
    })),
    models: modelsOf(site, place).map(model => ({ ...model, positions: model.positions.filter(([e, n]) => Math.hypot(e, n) < LOCAL_REACH_M) })),
    sources: sourcesOf(site),
  };
}

const places = groupIntoPlaces(loadSites());
const rocketNames = new Map(loadRockets().map(({ id, name }) => [id, name]));
/** What else people may type to find a site: its town and its rockets. */
const keywordsOf = ({ place: town, rockets = [], history = [] }) => [town, ...[...rockets, ...history].map(id => rocketNames.get(id))].join(' ');
const index = places.map(place => ({
  id: place.id, lat: place.lat, lon: place.lon, country: place.country,
  sites: place.sites.map(site => ({
    id: site.id, name: site.name, kind: site.kind, status: site.status, lat: site.lat, lon: site.lon, keywords: keywordsOf(site),
  })),
}));
save('lib/sites/places.json', index);

for (const place of places) {
  const ground = JSON.parse(readFileSync(project(`scripts/sites/ground/${place.id}.json`), 'utf8'));
  save(`public/data/sites/${place.id}.json`, {
    id: place.id, lat: place.lat, lon: place.lon, elevationM: place.elevationM, country: place.country, ground,
    sites: place.sites.map(site => detailsOf(site, place)),
  });
}
const rockets = loadRockets().map(({ id, name, maker, country, status, firstFlight, dims, stages, massAtLiftoffT, thrustAtLiftoffKN, payloadLeoKg, look, unverified, history, sources = [] }) =>
  ({ id, name, maker, country, status, firstFlight, dims, stages, massAtLiftoffT, thrustAtLiftoffKN, payloadLeoKg, look, unverified, history, sources: sources.slice(0, 5) }));
save('public/data/sites/rockets.json', rockets);

const models = places.flatMap(place => place.sites.flatMap(site => modelsOf(site, place)));
console.log(`${places.length} places, ${loadSites().length} sites, ${models.length} models in ${models.reduce((sum, { positions }) => sum + positions.length, 0)} positions, ${rockets.length} rockets`);
