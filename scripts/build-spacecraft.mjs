#!/usr/bin/env node
/**
 * Prepares the spacecraft beyond Earth for the app, from two fact files that
 * name their sources: solar/craft-facts.json (in space) and
 * solar/landed-facts.json (on the ground of other worlds).
 *
 * Output:
 *   lib/solar/craft.json, lib/solar/landed.json   names and places, for search and labels
 *   lib/solar/unplaced.json                       names of those that came down, nobody knows where
 *   public/data/solar/craft-details.json          the rest, loaded with the solar system
 *
 * Usage: node scripts/build-spacecraft.mjs
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { ARRIVALS, LEFT_OUT, LOST_ANYWHERE, SEEN_ON } from './solar/craft.mjs';
import { shortName } from './solar/landed-names.mjs';
import { MODELS } from './solar/craft-models.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (...path) => JSON.parse(readFileSync(resolve(ROOT, ...path), 'utf8'));
const save = (path, content) => writeFileSync(resolve(ROOT, path), content);
const lines = list => `[\n${list.map(entry => JSON.stringify(entry)).join(',\n')}\n]\n`;
const WORLDS = ['mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'ceres'];

const facts = readJson('scripts', 'solar', 'craft-facts.json').filter(({ id }) => !LEFT_OUT.includes(id));
const landed = readJson('scripts', 'solar', 'landed-facts.json');
const recorded = new Set(['tracks', 'past-tracks', 'orbiters'].flatMap(name => {
  const file = resolve(ROOT, 'public', 'data', 'solar', `${name}.json`);
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return Object.keys(data.tracks ?? data.orbiters);
}));

function whyUntracked({ id, status, stillExists }) {
  if (!stillExists) return 'gone';
  if (LOST_ANYWHERE.includes(id)) return 'lost';
  return status === 'working' ? 'unpublished' : 'silent';
}

const craft = facts.map(facts => {
  const { id, name, launched, center, lastKnownOrbit } = facts;
  const world = WORLDS.includes(center) ? center : null;
  const arrival = ARRIVALS[id] ?? (world && lastKnownOrbit && { since: lastKnownOrbit.epoch });
  return {
    id, name, launched,
    ...(world && arrival && { inOrbit: { world, ...arrival } }),
    ...(!recorded.has(id) && !(world && arrival) && { untracked: whyUntracked(facts) }),
    ...(SEEN_ON[id] && { seenOn: SEEN_ON[id] }),
    ...(MODELS[id] && { model: MODELS[id] }),
  };
});

const inSpace = new Set([...craft.map(({ id }) => id), ...recorded]);
/** Some craft were in space first and came down later: both are shown. */
const landedId = ({ id, kind }) => {
  if (!inSpace.has(id)) return id;
  return kind === 'lander' ? `${id}-touchdown` : `${id}-crash-site`;
};
/** Its place is on a small moon of that world, which has no globe of its own here. */
const isOnMoonOf = ({ onMoon }) => Boolean(onMoon);
const isPlaced = craft => craft.lat !== null && craft.lon !== null && !isOnMoonOf(craft);
/** Where names compete for room, the first in the list wins. */
const importance = ({ id, working, kind, reached }) => {
  if (working) return 0;
  if (/^apollo-\d+-lm$/.test(id)) return 1;
  if (reached === 'certain' && (kind === 'rover' || kind === 'lander' || kind === 'probe')) return 2;
  return 3;
};
const placed = landed
  .filter(isPlaced)
  .sort((a, b) => importance(a) - importance(b) || a.landed.localeCompare(b.landed));

const details = Object.fromEntries([
  ...facts.map(({ id, about, statusText, status, agency, massKg, sources }) =>
    [id, { about, status: statusText, isWorking: status === 'working', agency, massKg, sources }]),
  ...placed.map(({ id, about, name, kind, country, agency, landed: day, ended, working, reached, stillThere, positionMetres, massKg, landedLat, landedLon, distanceKm, sources }) =>
    [landedId({ id, kind }), { about, fullName: name, what: kind, country, agency, landed: day, ended, isWorking: working, reached, stillThere, positionMetres, massKg, landedAt: landedLat === null || landedLat === undefined ? null : [landedLat, landedLon], drivenKm: distanceKm, sources }]),
]);

save('lib/solar/craft.json', lines(craft));
save('lib/solar/landed.json', lines(placed.map(({ id, kind, name, world, lat, lon, landed: day }) => [landedId({ id, kind }), shortName(id, name), world, Number(lat.toFixed(4)), Number(lon.toFixed(4)), day])));
// Not those that still fly beside the world they touched
const unplaced = landed.filter(craft => !isPlaced(craft) && !isOnMoonOf(craft) && !craft.working);
save('lib/solar/unplaced.json', lines(unplaced.map(({ id, name, world }) => [shortName(id, name), world])));
save('public/data/solar/craft-details.json', JSON.stringify(details));
console.log(`${craft.length} in space (${craft.filter(({ untracked }) => untracked).length} untracked), ${placed.length} on the ground, ${unplaced.length} nobody knows where`);
