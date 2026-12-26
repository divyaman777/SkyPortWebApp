#!/usr/bin/env node
/**
 * Fetches every active satellite's orbit from CelesTrak and writes one compact
 * file the app can load: public/data/catalog.json
 *   { generatedAt, source, sats: [[name, category, line1, line2], ...] }
 *
 * Baking it once for everyone respects CelesTrak's usage policy (one download
 * per group per update) instead of sending every visitor there for 2.6 MB.
 *
 * Usage: node scripts/fetch-catalog.mjs [--from <dir with GROUP.csv files>]
 */

import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { ommToTle, parseOmmCsv } from './omm-to-tle.mjs';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'catalog.json');
const MIN_EXPECTED = 5000; // refuse to overwrite good data with a truncated reply
const MINUTES_PER_DAY = 1440;

// Groups whose members get a category outright; earlier groups win.
const CATEGORY_GROUPS = [
  ['stations', 'SPACE_STATION'],
  ['gnss', 'GPS_GNSS'],
  ['weather', 'WEATHER_SAT'],
  ['resource', 'EARTH_OBS'],
  ['amateur', 'AMATEUR_RADIO'],
];

// CelesTrak has no group for these, so match on the operator's naming.
const NAME_RULES = [
  ['SPACE_STATION', /^(ISS|CSS) \(/],
  ['COMMS', /^(STARLINK|ONEWEB|KUIPER|QIANFAN|HULIANWANG|IRIDIUM|GLOBALSTAR|ORBCOMM|GONETS|O3B|INTELSAT|EUTELSAT|SES|INMARSAT|TIANQI|KINEIS|CONNECTA|SPACEMOBILE|ASTRA|ECHOSTAR|GALAXY|GSAT|ZHONGXING|EXPRESS|TDRS|WGS|JCSAT|CHINASAT|ASIASAT|HISPASAT|TELSTAR|VIASAT|SKYTERRA|YAMAL|TURKSAT|THURAYA|RASSVET|GEESAT)\b/],
  ['EARTH_OBS', /^(FLOCK|SKYSAT|PELICAN|LEMUR|ICEYE|YAOGAN|GAOFEN|JILIN|SENTINEL|CAPELLA|UMBRA|BLACKSKY|GLOBAL|HAWK|NUSAT|SUPERVIEW|GRUS|QPS|STRIX|GHGSAT|WORLDVIEW|PLEIADES|LANDSAT|HAIYANG|TIANHUI|FORMOSAT|IRIDE|NINGXIA|HST|PIESAT|WILDFIRE|YUNYAO)\b/],
  ['WEATHER_SAT', /^(NOAA|GOES|METEOR-M|METOP|HIMAWARI|FENGYUN|YUNHAI|TIANMU|TOMORROW|DMSP|METEOSAT|GOMS|ELEKTRO)\b/],
];

const isGeostationary = line2 => {
  const revsPerDay = parseFloat(line2.slice(52, 63));
  return Math.abs(MINUTES_PER_DAY / revsPerDay - 1436) < 15;
};

function parseGroup(csv) {
  const omms = parseOmmCsv(csv);
  const sats = omms.map(ommToTle).filter(Boolean);
  if (sats.length < omms.length) {
    console.warn(`[CATALOG] Left out ${omms.length - sats.length} satellites whose numbers do not fit a TLE`);
  }
  return sats;
}

async function loadGroup(group, fromDir) {
  if (fromDir) return parseGroup(readFileSync(resolve(fromDir, `${group}.csv`), 'utf8'));
  // Not FORMAT=TLE: that leaves out every satellite launched since July 2026
  const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=CSV`);
  if (!res.ok) throw new Error(`CelesTrak returned ${res.status} for ${group}`);
  return parseGroup(await res.text());
}

async function main() {
  const flag = process.argv.indexOf('--from');
  const fromDir = flag > 0 ? process.argv[flag + 1] : null;

  const active = await loadGroup('active', fromDir);
  if (active.length < MIN_EXPECTED) throw new Error(`Only ${active.length} satellites received`);

  const categoryByNorad = new Map();
  for (const [group, category] of CATEGORY_GROUPS) {
    for (const sat of await loadGroup(group, fromDir)) {
      if (!categoryByNorad.has(sat.noradId)) categoryByNorad.set(sat.noradId, category);
    }
  }

  const categorize = sat =>
    categoryByNorad.get(sat.noradId) ??
    NAME_RULES.find(([, pattern]) => pattern.test(sat.name))?.[0] ??
    (isGeostationary(sat.line2) ? 'COMMS' : 'OTHER');

  const sats = active.map(sat => [sat.name, categorize(sat), sat.line1, sat.line2]);
  mkdirSync(dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), source: 'CelesTrak', sats }));

  const counts = {};
  for (const [, category] of sats) counts[category] = (counts[category] ?? 0) + 1;
  console.log(`[CATALOG] ${sats.length} satellites`, counts);
}

main().catch(err => {
  console.error('[CATALOG] Fatal error:', err.message);
  process.exit(1);
});
