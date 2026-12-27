#!/usr/bin/env node
/**
 * Lines and names of the constellations and names of the brightest stars, for
 * the picture of tonight's sky. From d3-celestial by Olaf Frohn (BSD 3-Clause;
 * the licence is written into the file).
 *
 * Output: public/data/sky-figures.json
 *   figures: [name, rank (1 = well known), [label RA, Dec], [[RA, Dec, RA, Dec, ...], ...]]   degrees, J2000
 *   stars:   [name, RA, Dec, magnitude]
 *
 * Usage: npm run build-sky-figures
 */

import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const SOURCE = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master';
const OUTPUT = resolve(fileURLToPath(import.meta.url), '..', '..', 'public/data/sky-figures.json');
const FAINTEST_NAMED_STAR = 1.7;

const get = async file => {
  const response = await fetch(`${SOURCE}/${file}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`${file} answered with ${response.status}`);
  return response;
};
const round = value => Math.round(value * 100) / 100;
const place = ([ra, dec]) => [round((ra + 360) % 360), round(dec)];

const [lines, names, stars, starNames, licence] = await Promise.all([
  get('data/constellations.lines.json').then(r => r.json()), get('data/constellations.json').then(r => r.json()),
  get('data/stars.6.json').then(r => r.json()), get('data/starnames.json').then(r => r.json()), get('LICENSE').then(r => r.text()),
]);

const nameOf = new Map(names.features.map(({ id, properties, geometry }) => [id, { name: properties.name, rank: Number(properties.rank), at: geometry.coordinates }]));
const figures = lines.features.map(({ id, geometry }) => {
  const { name, rank, at } = nameOf.get(id);
  return [name, rank, place(at), geometry.coordinates.map(line => line.flatMap(place))];
});
const bright = stars.features
  .filter(({ id, properties }) => properties.mag <= FAINTEST_NAMED_STAR && starNames[id]?.name)
  .sort((a, b) => a.properties.mag - b.properties.mag)
  .map(({ id, properties, geometry }) => [starNames[id].name, ...place(geometry.coordinates), properties.mag]);

writeFileSync(OUTPUT, JSON.stringify({ licence, figures, stars: bright }));
console.log(`${figures.length} constellations, ${bright.length} stars: ${bright.map(([name]) => name).join(', ')}`);
