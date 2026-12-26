#!/usr/bin/env node
/**
 * Carries on the paths of spacecraft that are still flown. JPL Horizons only
 * predicts most of them some weeks or months ahead, so the ones in
 * public/data/solar/ run out. Run once a week by .github/workflows/update-paths.yml;
 * the app lays the result over the paths it comes with (lib/solar/path-updates.ts).
 *
 * Recorded again is every craft whose path in the repo ends within a year. A new
 * path must agree with the old one on days that were over when that was made; the
 * past does not change, so a difference means that something is wrong with the new
 * one. Craft that cannot be refreshed keep what was published last time, and when
 * that happens to most of them the job fails without writing anything.
 *
 * Output: <file>, which holds the last result when there is one
 *   { source, generatedAt, tracks: { [id]: TrackSegment[] }, orbiters: { [id]: OrbiterPath } }
 *
 * Usage: node scripts/refresh-paths.mjs <file>
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { orbiterEnd } from '../lib/orbiter-path.mjs';
import { agrees, orbitsAgree, trackEnd } from './solar/compare-paths.mjs';
import { dayOf, isoDayOf, lastDayOf } from './solar/horizons.mjs';
import { ORBITERS } from './solar/orbiters.mjs';
import { orbitOf } from './solar/record-orbit.mjs';
import { continuedTrack } from './solar/record-track.mjs';
import { refreshAll } from './solar/refresh-all.mjs';
import { TRACKED } from './solar/tracked-objects.mjs';

const REFRESH_WITHIN_DAYS = 365;
const LONGEST_DAYS = 550;
/** How far a new path goes back before the day on which the old one was made. */
const OVERLAP_DAYS = 30;
const ENDS_SOON_DAYS = 14;
const LEAST_SHARE_REFRESHED = 0.5;
/** More than this and the place in an orbit would be a guess. */
const MOST_ORBIT_ERROR = 0.1;

const DATA = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar');
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const isoDay = (date, days = 0) => new Date(new Date(date).getTime() + days * 86400000).toISOString().slice(0, 10);
const earlier = (a, b) => (a < b ? a : b);
const later = (a, b) => (a > b ? a : b);

const now = new Date().toISOString();
const today = dayOf(isoDay(now));
const runsOut = end => end < today + REFRESH_WITHIN_DAYS;

/** The end of JPL's prediction, or as far ahead as is worth having. */
async function endOf(horizons) {
  const last = await lastDayOf(horizons);
  if (dayOf(last) <= today) throw new Error(`JPL's prediction ended on ${last}`);
  return earlier(last, isoDay(now, LONGEST_DAYS));
}

async function refreshTrack(craft, known, madeAt) {
  const pastUntil = Math.min(dayOf(isoDay(madeAt)), trackEnd(known));
  const from = later(craft.from.slice(0, 10), isoDayOf(pastUntil - OVERLAP_DAYS));
  const track = await continuedTrack(craft, from, await endOf(craft.horizons));
  if (!agrees(track, known, dayOf(from), pastUntil)) throw new Error('its new path does not fit the old one in the past');
  if (trackEnd(track) < today) throw new Error(`it went into orbit around ${craft.arrivesAt}; record that orbit from now on (scripts/solar/orbiters.mjs)`);
  return track;
}

async function refreshOrbit(orbiter, known, madeAt) {
  const { path, error } = await orbitOf(orbiter, await endOf(orbiter.horizons));
  if (error.typical > error.radius * MOST_ORBIT_ERROR) throw new Error(`its orbit is off by ${error.typical.toFixed(0)} km`);
  if (!orbitsAgree(path, known, Math.min(dayOf(isoDay(madeAt)), orbiterEnd(known)))) throw new Error('its new orbit does not fit the old one in the past');
  return path;
}

const isOnGitHub = Boolean(process.env.GITHUB_ACTIONS);
const warn = message => console.warn(isOnGitHub ? `::warning::${message}` : `Warning: ${message}`);

/** Lists how far each path reaches now. */
function report(paths, endOfPath) {
  for (const [id, path] of Object.entries(paths)) {
    const end = endOfPath(path);
    console.log(`${id.padEnd(28)} until ${isoDayOf(end)}`);
    const daysLeft = Math.floor(end - today);
    if (daysLeft < ENDS_SOON_DAYS) warn(`${id}: its path ends in ${daysLeft} days`);
  }
}

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/refresh-paths.mjs <file>');
const previous = existsSync(file) ? readJson(file) : { tracks: {}, orbiters: {} };
const tracks = readJson(resolve(DATA, 'tracks.json'));
const orbits = readJson(resolve(DATA, 'orbiters.json'));

/** Last time's paths, without those that the repo has caught up with. */
const stillAhead = (paths, known, endOfPath) =>
  Object.fromEntries(Object.entries(paths).filter(([id, path]) => known[id] && endOfPath(path) > endOfPath(known[id])));

const travellers = TRACKED.filter(({ id, isSpacecraft, hasArrived }) =>
  isSpacecraft && !hasArrived && tracks.tracks[id] && runsOut(trackEnd(tracks.tracks[id])));
const orbiters = ORBITERS.filter(({ id }) => orbits.orbiters[id] && runsOut(orbiterEnd(orbits.orbiters[id])));

const newTracks = await refreshAll(travellers, stillAhead(previous.tracks, tracks.tracks, trackEnd), craft => refreshTrack(craft, tracks.tracks[craft.id], tracks.generatedAt), warn);
const newOrbits = await refreshAll(orbiters, stillAhead(previous.orbiters, orbits.orbiters, orbiterEnd), craft => refreshOrbit(craft, orbits.orbiters[craft.id], orbits.made), warn);
report(newTracks.paths, trackEnd);
report(newOrbits.paths, orbiterEnd);

const [wanted, refreshed] = [travellers.length + orbiters.length, newTracks.refreshed + newOrbits.refreshed];
if (refreshed < wanted * LEAST_SHARE_REFRESHED) throw new Error(`Only ${refreshed} of ${wanted} spacecraft could be refreshed; nothing was written`);
const content = JSON.stringify({ source: 'JPL Horizons', generatedAt: now, tracks: newTracks.paths, orbiters: newOrbits.paths });
writeFileSync(file, content);
console.log(`Refreshed ${refreshed} of ${wanted} spacecraft, ${Math.round(content.length / 1024)} KB`);
