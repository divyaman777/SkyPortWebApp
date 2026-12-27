#!/usr/bin/env node
/**
 * Packs four photographed materials into two strips, for what the ground looks
 * like closer up than any photo from the air shows it. In the order grass, soil,
 * paving, rock, from the top down:
 *
 *   public/textures/sites/ground-colour.webp  colour as a share of the material's mean (128 = the mean)
 *   public/textures/sites/ground-shape.webp   slope east and north (128 = level), roughness
 *
 * Source: ambientCG.com, Creative Commons CC0 1.0. Unpack their 1K-JPG files into
 * folders of the same names.
 *
 * Usage: node scripts/build-ground-detail.mjs <folder>
 */

import { resolve } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const TEXTURES = resolve(fileURLToPath(import.meta.url), '../../public/textures/sites');
const MATERIALS = ['Grass004', 'Ground054', 'Concrete046', 'Rock030'];
const SIDE = 512;
const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/build-ground-detail.mjs <folder>');

const read = (name, kind) => sharp(resolve(folder, name, `${name}_1K-JPG_${kind}.jpg`)).removeAlpha().toColourspace('srgb').resize(SIDE, SIDE).raw().toBuffer();

/** Stains and blotches wider than this would repeat visibly from tile to tile. */
const LEVEL_SIGMA = 60;

async function shareOfMean(colour) {
  const raw = { raw: { width: SIDE, height: SIDE, channels: 3 } };
  const tiled = await sharp(colour, raw).extend({ top: SIDE / 2, bottom: SIDE / 2, left: SIDE / 2, right: SIDE / 2, extendWith: 'repeat' }).raw().toBuffer();
  const wide = { raw: { width: SIDE * 2, height: SIDE * 2, channels: 3 } };
  const blurred = await sharp(await sharp(tiled, wide).blur(LEVEL_SIGMA).raw().toBuffer(), wide).extract({ left: SIDE / 2, top: SIDE / 2, width: SIDE, height: SIDE }).raw().toBuffer();
  return Buffer.from(colour.map((value, k) => Math.min(255, Math.round((value / Math.max(1, blurred[k])) * 128))));
}

const [colours, shapes] = [[], []];
for (const name of MATERIALS) {
  const [colour, normal, roughness] = await Promise.all(['Color', 'NormalGL', 'Roughness'].map(kind => read(name, kind)));
  colours.push(await shareOfMean(colour));
  shapes.push(Buffer.from(normal.map((value, k) => (k % 3 === 2 ? roughness[k] : value))));
}
const strip = { raw: { width: SIDE, height: SIDE * MATERIALS.length, channels: 3 } };
await sharp(Buffer.concat(colours), strip).webp({ quality: 82, effort: 6 }).toFile(resolve(TEXTURES, 'ground-colour.webp'));
await sharp(Buffer.concat(shapes), strip).webp({ quality: 88, effort: 6 }).toFile(resolve(TEXTURES, 'ground-shape.webp'));
