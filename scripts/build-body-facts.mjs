#!/usr/bin/env node
/**
 * Physical facts about the solar system's worlds, copied from JPL's tables so
 * that no number in the app is typed in by hand.
 *
 * Output: lib/solar/facts.json  { [id]: BodyFacts }  (type in lib/solar/bodies.ts)
 *
 * Usage: node scripts/build-body-facts.mjs
 */

import { writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'solar', 'facts.json');
const PLANETS_URL = 'https://ssd.jpl.nasa.gov/planets/phys_par.html';
const MOONS_URL = 'https://ssd.jpl.nasa.gov/sats/phys_par/';
const MOON_ORBITS_URL = 'https://ssd.jpl.nasa.gov/sats/elem/';
const DISCOVERY_URL = 'https://ssd.jpl.nasa.gov/sats/discovery.html';
/** Shapes and spin axes as NASA's navigators use them (IAU working group, 2015). */
const CONSTANTS_URL = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc';
const SBDB = 'https://ssd-api.jpl.nasa.gov/sbdb.api';
const GRAVITATIONAL_CONSTANT = 6.6743e-20; // km³/(kg s²)
const YEAR_DAYS = 365.25;

const MOONS = ['Moon', 'Phobos', 'Deimos', 'Io', 'Europa', 'Ganymede', 'Callisto', 'Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea',
  'Titan', 'Iapetus', 'Miranda', 'Ariel', 'Umbriel', 'Titania', 'Oberon', 'Triton', 'Charon'];

/** App id → number in the constants file. */
const NAIF_IDS = {
  sun: 10, mercury: 199, venus: 299, earth: 399, mars: 499, jupiter: 599, saturn: 699, uranus: 799, neptune: 899, pluto: 999,
  moon: 301, phobos: 401, deimos: 402, io: 501, europa: 502, ganymede: 503, callisto: 504,
  mimas: 601, enceladus: 602, tethys: 603, dione: 604, rhea: 605, titan: 606, iapetus: 608,
  ariel: 701, umbriel: 702, titania: 703, oberon: 704, miranda: 705, triton: 801, charon: 901,
  ceres: 2000001, vesta: 2000004, eros: 2000433, itokawa: 2025143, 'churyumov-gerasimenko': 1000012,
};

/** App id → JPL designation. */
const SMALL_BODIES = {
  sedna: '90377', quaoar: '50000', gonggong: '225088',
  vesta: '4', pallas: '2', hygiea: '10', 'psyche-asteroid': '16', eros: '433', bennu: '101955', ryugu: '162173', itokawa: '25143',
  didymos: '65803', apophis: '99942', arrokoth: '486958', oumuamua: '1I',
  halley: '1P', encke: '2P', 'churyumov-gerasimenko': '67P', 'pons-brooks': '12P', 'swift-tuttle': '109P', 'tempel-tuttle': '55P',
  'hale-bopp': 'C/1995 O1', neowise: 'C/2020 F3', 'tsuchinshan-atlas': 'C/2023 A3', borisov: '2I', 'atlas-interstellar': '3I',
  'c2026-o1': 'C/2026 O1', 'c2026-c1': 'C/2026 C1', 'c2025-y1': 'C/2025 Y1',
};

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.text();
}

const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const tableRows = html => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
  .map(([, row]) => [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(([, cell]) => plain(cell)));
const leadingNumber = text => { const value = parseFloat(text); return Number.isFinite(value) ? value : undefined; };

/** JPL lists planets' masses in 10^24 kg and dwarf planets' in 10^18 kg. */
function planetFacts(html) {
  const facts = {};
  let massUnit = 0;
  for (const cells of tableRows(html)) {
    const unit = cells.find(cell => /10 (24|18) kg/.test(cell));
    if (unit) massUnit = Number(`1e${unit.match(/10 (24|18) kg/)[1]}`);
    const [name, equatorial, mean, mass, density, spin, year, , albedo, gravity, escape] = cells;
    if (cells.length < 11 || !massUnit || leadingNumber(mean) === undefined) continue;
    facts[name.toLowerCase()] = {
      equatorialRadiusKm: leadingNumber(equatorial), radiusKm: leadingNumber(mean), massKg: leadingNumber(mass) * massUnit,
      density: leadingNumber(density), spinDays: leadingNumber(spin), yearDays: leadingNumber(year) * YEAR_DAYS,
      albedo: leadingNumber(albedo), gravity: leadingNumber(gravity), escapeKmS: leadingNumber(escape), source: PLANETS_URL,
    };
  }
  return facts;
}

function moonFacts(physical, orbits, discoveries) {
  const rows = tableRows(physical);
  const orbitRows = tableRows(orbits);
  const discoveryRows = tableRows(discoveries);
  return Object.fromEntries(MOONS.map(name => {
    const [, , , gm, radius, density] = rows.find(cells => cells[1] === name);
    const orbit = orbitRows.find(cells => cells[2] === name);
    const discovery = discoveryRows.find(cells => cells[1] === name);
    const [gmValue, radiusKm] = [leadingNumber(gm), leadingNumber(radius)];
    return [name.toLowerCase(), {
      radiusKm, massKg: Number((gmValue / GRAVITATIONAL_CONSTANT).toPrecision(4)), density: leadingNumber(density),
      gravity: Number(((gmValue / radiusKm ** 2) * 1000).toPrecision(3)), distanceKm: leadingNumber(orbit[7]), yearDays: leadingNumber(orbit[13]),
      ...(discovery && { discovered: discovery[3], discoverer: discovery[4] }), source: MOONS_URL,
    }];
  }));
}

/** The database names who first saw its return of 1758; people had watched it since antiquity. */
const KNOWN_SINCE_ANTIQUITY = ['1P'];

const ELONGATED = 1.5;
/** Half axes of a body that was only measured along and across: taken as round across. */
function shapeFrom(extent) {
  const [along, across, third] = (extent ?? '').split('x').map(Number);
  return along > across * ELONGATED && !third ? [along / 2, across / 2, across / 2] : undefined;
}

async function smallBodyFacts([id, designation]) {
  const query = new URLSearchParams({ des: designation, 'phys-par': 'true', discovery: 'true' });
  const { object, orbit, phys_par: physical = [], discovery } = JSON.parse(await fetchText(`${SBDB}?${query}`));
  const parameter = name => leadingNumber(physical.find(({ name: key }) => key === name)?.value);
  const element = name => leadingNumber(orbit.elements.find(({ name: key }) => key === name)?.value);
  const diameter = parameter('diameter');
  const extentKm = physical.find(({ name }) => name === 'extent')?.value;
  return [id, {
    fullName: object.fullname, kind: object.orbit_class.name,
    ...(diameter && { radiusKm: diameter / 2 }), albedo: parameter('albedo'),
    ...(parameter('rot_per') && { spinDays: parameter('rot_per') / 24 }),
    extentKm, radiiKm: shapeFrom(extentKm),
    yearDays: element('per'), eccentricity: element('e'), perihelionAu: element('q'), aphelionAu: element('ad'),
    ...(!KNOWN_SINCE_ANTIQUITY.includes(designation) && { discovered: discovery?.date, discoverer: discovery?.who ?? discovery?.name }),
    source: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(designation)}`,
  }];
}

/** Later definitions in the file replace earlier ones, as SPICE itself reads it. */
function shapesAndSpins(text) {
  const values = new Map([...text.matchAll(/^\s*(BODY\d+_\w+)\s*=\s*\(([^)]*)\)/gm)]
    .map(([, key, list]) => [key, list.trim().split(/[\s,]+/).map(Number)]));
  return Object.entries(NAIF_IDS).map(([id, naif]) => {
    const [radiiKm, ra, dec, spin] = ['RADII', 'POLE_RA', 'POLE_DEC', 'PM'].map(name => values.get(`BODY${naif}_${name}`));
    if (!radiiKm || !ra) throw new Error(`${id} is missing from ${CONSTANTS_URL}`);
    return [id, { radiiKm, poleRaDec: [ra[0], dec[0]], spinDeg: [spin[0], spin[1]] }];
  });
}

const constants = await fetchText(CONSTANTS_URL);
const [planets, physical, orbits, discoveries] = await Promise.all([PLANETS_URL, MOONS_URL, MOON_ORBITS_URL, DISCOVERY_URL].map(fetchText));
const facts = { ...planetFacts(planets), ...moonFacts(physical, orbits, discoveries) };
for (const entry of Object.entries(SMALL_BODIES)) {
  const [id, found] = await smallBodyFacts(entry); // JPL asks for one request at a time
  facts[id] = found;
}
for (const [id, shape] of shapesAndSpins(constants)) facts[id] = { ...facts[id], ...shape };
writeFileSync(OUT_FILE, `${JSON.stringify(facts, null, 1)}\n`);
console.log(`${Object.keys(facts).length} worlds: ${Object.keys(facts).join(', ')}`);
