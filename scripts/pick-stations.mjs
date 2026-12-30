/**
 * Takes the orbits of the space stations and Hubble out of the catalogue, as the
 * small file that the pages of the cities are built from and can ask for again.
 *
 * node scripts/pick-stations.mjs <catalog.json> <stations.json>
 */

import { readFileSync, writeFileSync } from 'node:fs';

const FOLLOWED = [25544, 48274, 20580]; // as CRAFTS in lib/tonight/evening.ts

const [catalogFile, outFile] = process.argv.slice(2);
const { generatedAt, sats } = JSON.parse(readFileSync(catalogFile, 'utf8'));
const orbits = FOLLOWED.flatMap(noradId => {
  const sat = sats.find(([, , line1]) => line1.slice(2, 7) === String(noradId));
  return sat ? [[noradId, sat[2], sat[3]]] : [];
});
if (!orbits.some(([noradId]) => noradId === FOLLOWED[0])) throw new Error('The space station is not in the catalogue');
writeFileSync(outFile, JSON.stringify({ generatedAt, orbits }));
console.log(`[STATIONS] ${orbits.length} orbits`);
