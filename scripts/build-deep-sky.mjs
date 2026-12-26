#!/usr/bin/env node
/**
 * Bakes the nebulae, star clusters and galaxies of the solar system view.
 *
 * Output:
 *   public/textures/deep-sky/<id>.webp   the photo, for looking at it through a telescope
 *   public/textures/deep-sky/small.webp  all of them in a grid, for the sky as a whole
 *   lib/solar/deep-sky.json              where each one lies, and what the panel says
 *
 * The photos are cropped, made smaller, and the glow of the night sky behind
 * them is taken away so that they fade into the black around them.
 *
 * Usage: node scripts/build-deep-sky.mjs <download-dir>
 */

import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { OBJECTS } from './deep-sky/objects.mjs';
import { placeOnSky, preparePhoto, WHOLE } from './deep-sky/photo.mjs';
import { photoFile } from './deep-sky/sources.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public', 'textures', 'deep-sky');
const measured = JSON.parse(readFileSync(resolve(ROOT, 'scripts', 'deep-sky', 'measured.json'), 'utf8'));
const [downloadDir] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: node scripts/build-deep-sky.mjs <download-dir>');

const PHOTO_PX = 1800;
const CELL_PX = 256;
const GRID = { columns: 8, rows: 4 }; // also in components/solar/deep-sky.tsx
mkdirSync(OUT_DIR, { recursive: true });
if (OBJECTS.length > GRID.columns * GRID.rows) throw new Error('The grid of small photos is full');
const cells = [];
const objects = [];
for (const [index, { photo: name, crop = WHOLE, ...object }] of OBJECTS.entries()) {
  if (!measured[name]) throw new Error(`${name} is not measured yet: run scripts/measure-deep-sky.mjs`);
  const photo = await preparePhoto(await photoFile(downloadDir, name), crop);
  const { size } = await photo.clone().resize(PHOTO_PX, PHOTO_PX, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 74, effort: 6 }).toFile(resolve(OUT_DIR, `${object.id}.webp`));
  cells.push({
    input: await photo.clone().resize(CELL_PX, CELL_PX, { fit: 'fill' }).png().toBuffer(),
    left: (index % GRID.columns) * CELL_PX, top: Math.floor(index / GRID.columns) * CELL_PX,
  });
  objects.push({ ...object, ...placeOnSky(measured[name], crop) });
  console.log(`${object.id.padEnd(10)} ${(size / 1024).toFixed(0)} KB`);
}
const grid = sharp({ create: { width: GRID.columns * CELL_PX, height: GRID.rows * CELL_PX, channels: 3, background: '#000' } });
const { size } = await grid.composite(cells).webp({ quality: 80, effort: 6 }).toFile(resolve(OUT_DIR, 'small.webp'));
writeFileSync(resolve(ROOT, 'lib', 'solar', 'deep-sky.json'), `${JSON.stringify(objects, null, 1)}\n`);
console.log(`${objects.length} photos, grid ${(size / 1024).toFixed(0)} KB`);
