/**
 * The stars in a photo with their distances: ESA's Gaia DR3 and the distances
 * that Bailer-Jones et al. (2021) worked out from it.
 */

import { readFileSync } from 'fs';
import { source } from './sources.mjs';

const GAIA = 'https://gea.esac.esa.int/tap-server/tap/sync';
const MOST_STARS = 9000;

/** About as faint as the photo shows, whatever its size. */
function faintestMagnitude(halfDiagonal) {
  if (halfDiagonal > 2) return 11.5;
  if (halfDiagonal > 0.8) return 14;
  if (halfDiagonal > 0.35) return 16.5;
  return halfDiagonal > 0.15 ? 19 : 20.5;
}

const COLUMNS = ['source_id', 'ra', 'dec', 'phot_g_mean_mag', 'bp_rp', 'parallax', 'parallax_error', 'pmra', 'pmdec', 'r_med_geo', 'r_lo_geo', 'r_hi_geo'];

/** Brightest first. Distances in parsecs; null where Gaia has none. */
export async function readStars(directory, { id, ra, dec, width, height }) {
  const half = Math.hypot(width, height) / 2 / 60;
  const query = `SELECT TOP ${MOST_STARS} g.${COLUMNS.slice(0, 9).join(', g.')}, d.${COLUMNS.slice(9).join(', d.')}`
    + ' FROM gaiadr3.gaia_source AS g LEFT JOIN external.gaiaedr3_distance AS d ON g.source_id = d.source_id'
    + ` WHERE g.phot_g_mean_mag < ${faintestMagnitude(half)}`
    + ` AND 1 = CONTAINS(POINT('ICRS', g.ra, g.dec), CIRCLE('ICRS', ${ra}, ${dec}, ${half})) ORDER BY g.phot_g_mean_mag`;
  const body = new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: query });
  const file = await source(directory, `${id}.csv`, GAIA, { method: 'POST', body });
  return readFileSync(file, 'utf8').trim().split('\n').slice(1).map(line => {
    const cells = line.split(',').map(cell => (cell === '' || cell === 'null' ? null : Number(cell)));
    const [, starRa, starDec, magnitude, colour, parallax, , pmRa, pmDec, distance, nearest, farthest] = cells;
    return { ra: starRa, dec: starDec, magnitude, bpRp: colour, parallax, pmRa, pmDec, distance, nearest, farthest };
  });
}
