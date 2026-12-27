#!/usr/bin/env node
/**
 * Stars whose distance is known well, for "my birthday star" and for saying when
 * a star's light left it. Distances: ESA's Hipparcos mission, new reduction (van
 * Leeuwen 2007), from ESA's archive. Names: IAU Catalog of Star Names; the others
 * by Greek letter, from d3-celestial (BSD 3-Clause).
 *
 * Output: public/data/star-distances.json
 *   [name, right ascension, declination, magnitude, light-years], degrees, J2000; the brightest first
 *
 * Usage: npm run build-star-distances [-- <saved-answer.csv>]     the archive is often too busy to answer
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const OUTPUT = resolve(fileURLToPath(import.meta.url), '../../public/data/star-distances.json');
const ARCHIVE = 'https://gea.esac.esa.int/tap-server/tap/sync';
const STAR_NAMES = 'https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt';
const CELESTIAL = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data';

const FAINTEST = 4.8; // still easy to see away from a big city
const NEAREST_PARALLAX = 27; // milliarcseconds: 121 light-years, longer than a life
const LARGEST_ERROR = 0.02; // a year in fifty
const LIGHT_YEARS_PER_PARSEC = 3.261564;

const GREEK = {
  α: 'Alpha', β: 'Beta', γ: 'Gamma', δ: 'Delta', ε: 'Epsilon', ζ: 'Zeta', η: 'Eta', θ: 'Theta', ι: 'Iota', κ: 'Kappa', λ: 'Lambda', μ: 'Mu',
  ν: 'Nu', ξ: 'Xi', ο: 'Omicron', π: 'Pi', ρ: 'Rho', σ: 'Sigma', τ: 'Tau', υ: 'Upsilon', φ: 'Phi', χ: 'Chi', ψ: 'Psi', ω: 'Omega',
};

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

const [saved] = process.argv.slice(2);
const query = `SELECT n.hip, n.ra, n.dec, n.plx, n.e_plx, h.vmag FROM public.hipparcos_newreduction AS n `
  + `JOIN public.hipparcos AS h ON h.hip = n.hip WHERE h.vmag < ${FAINTEST} AND n.plx > ${NEAREST_PARALLAX}`;
const search = new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: query });
const [table, properNames, letters, constellations] = await Promise.all([
  saved ? readFileSync(saved, 'utf8') : get(`${ARCHIVE}?${search}`).then(r => r.text()), get(STAR_NAMES).then(r => r.text()),
  get(`${CELESTIAL}/starnames.json`).then(r => r.json()), get(`${CELESTIAL}/constellations.json`).then(r => r.json()),
]);

/** By Hipparcos number. The list has columns of fixed width; the numbers sit between the magnitude's band and the position. */
const iauNames = new Map(properNames.split('\n').filter(line => line && !/^[#$]/.test(line)).flatMap(line => {
  const found = line.slice(36).match(/\s[VGK]\s+(\d+)\s/);
  return found ? [[Number(found[1]), line.slice(18, 36).trim()]] : [];
}));
const genitives = new Map(constellations.features.map(({ id, properties }) => [id, properties.gen]));

function nameOf(hip) {
  if (iauNames.has(hip)) return iauNames.get(hip);
  const { bayer = '', c } = letters[hip] ?? {};
  const [, letter, number = ''] = bayer.match(/^(\p{L})(\d*)$/u) ?? [];
  const genitive = genitives.get(c);
  return GREEK[letter] && genitive ? `${GREEK[letter]}${number && ` ${number}`} ${genitive}` : null;
}

const [head, ...rows] = table.trim().split('\n').map(line => line.split(','));
if (head[0] !== 'hip') throw new Error(`The archive answered: ${table.slice(0, 200)}`);
const stars = rows.map(row => row.map(Number))
  .filter(([, , , parallax, error, magnitude]) => parallax > NEAREST_PARALLAX && error / parallax < LARGEST_ERROR && magnitude < FAINTEST)
  .map(([hip, ra, dec, parallax, , magnitude]) =>
    [nameOf(hip), Number(ra.toFixed(3)), Number(dec.toFixed(3)), magnitude, Number(((1000 / parallax) * LIGHT_YEARS_PER_PARSEC).toFixed(1))])
  .filter(([name]) => name)
  .sort((a, b) => a[3] - b[3]);

writeFileSync(OUTPUT, JSON.stringify(stars));
console.log(`${stars.length} stars, ${rows.length - stars.length} left out for want of a name or a good distance`);
