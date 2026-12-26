#!/usr/bin/env node
/**
 * Measures where the deep sky photos lie, from the stars in them.
 *
 * Writes scripts/deep-sky/measured.json:
 *   { [photo]: { ra, dec, width, height, north, stars, errorArcsec } }
 *   J2000 degrees, sizes in arcminutes, north = degrees left of the photo's top,
 *   stars = how many agree with Gaia, errorArcsec = how well.
 *
 * Usage: node scripts/measure-deep-sky.mjs <download-dir> [photo ...]
 *   Run scripts/build-deep-sky.mjs afterwards. Only needed for new photos.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { OBJECTS } from './deep-sky/objects.mjs';
import { solvePhoto } from './deep-sky/plate-solve.mjs';
import { readPublished, source } from './deep-sky/sources.mjs';

const MEASURED = resolve(dirname(fileURLToPath(import.meta.url)), 'deep-sky', 'measured.json');
const [downloadDir, ...only] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: node scripts/measure-deep-sky.mjs <download-dir> [photo ...]');

const GAIA = 'https://gea.esac.esa.int/tap-server/tap/sync';
const MIN_STARS = 15;

/** Mosaics of many degrees are not one flat picture, so allow them more. */
const LOOSE = { scaleSlack: 0.03, turnSlack: 1.5, toleranceShare: 0.0015 };
const LOOSE_ABOVE_ARCMIN = 300;

/** About as many stars as the photo shows clearly, whatever its size. */
function faintestMagnitude(halfDiagonal) {
  if (halfDiagonal > 2) return 10.5;
  if (halfDiagonal > 0.8) return 12.2;
  if (halfDiagonal > 0.35) return 13.5;
  return halfDiagonal > 0.15 ? 17.5 : 19;
}

async function gaiaStars(photo, { ra, dec, width, height }) {
  const half = Math.hypot(width, height) / 2 / 60;
  const query = `SELECT TOP 900 ra, dec FROM gaiadr3.gaia_source WHERE phot_g_mean_mag < ${faintestMagnitude(half)}`
    + ` AND 1 = CONTAINS(POINT('ICRS', ra, dec), CIRCLE('ICRS', ${ra}, ${dec}, ${Math.min(half * 1.8, half + 1.2)})) ORDER BY phot_g_mean_mag`;
  const body = new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: query });
  const file = await source(downloadDir, `${photo}.csv`, GAIA, { method: 'POST', body });
  return readFileSync(file, 'utf8').trim().split('\n').slice(1).map(line => {
    const [starRa, starDec] = line.split(',').map(Number);
    return { ra: starRa, dec: starDec };
  });
}

const measured = existsSync(MEASURED) ? JSON.parse(readFileSync(MEASURED, 'utf8')) : {};
for (const { photo, page } of OBJECTS) {
  if (only.length > 0 ? !only.includes(photo) : measured[photo]) continue;
  const { file, published } = await readPublished(downloadDir, photo, page);
  const found = await solvePhoto(file, published, await gaiaStars(photo, published), published.width > LOOSE_ABOVE_ARCMIN ? LOOSE : {});
  if (found.stars < MIN_STARS) throw new Error(`${photo}: only ${found.stars} stars agree`);
  const round = (value, digits) => Number(value.toFixed(digits));
  measured[photo] = {
    ra: round(found.ra, 5), dec: round(found.dec, 5), width: round(found.width, 3), height: round(found.height, 3),
    north: round(found.north, 3), stars: found.stars, errorArcsec: round(found.errorArcsec, 1),
  };
  console.log(photo, measured[photo]);
}
writeFileSync(MEASURED, `${JSON.stringify(measured, null, 1)}\n`);
