#!/usr/bin/env node
/**
 * Bakes the relief of the Moon's near side for the posts, from the heights that
 * LRO's laser altimeter measured (NASA SVS CGI Moon Kit, 16 to a degree).
 *
 * The Sun always stands over the Moon's equator, give or take 1.6 degrees. So
 * along the edge of day it shines from due east or due west at every latitude,
 * and two pictures of how high the horizon is to either side give true shadows.
 *
 * Output: public/textures/cinema/moon-{slope-east,slope-north,horizon-east,horizon-west}.webp
 *         longitudes -100 to 100, north up. Slopes: sine, -1 to 1. Horizons: square root of 0 to 45 degrees.
 *
 * Usage: node scripts/build-near-side.mjs [file already downloaded]
 */

import { mkdirSync, readFileSync, statSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'textures', 'cinema');
const HEIGHTS_URL = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_16_uint.tif';
const PER_DEGREE = 16;
const HALF_SPAN = 100;
const RADIUS = 1_737_400;
/** The file counts half metres from a radius of 1,727,400 m. */
const metresOf = count => count / 2 - 10_000;
const FARTHEST_SHADOW = 250_000; // metres
const rad = Math.PI / 180;

const [given] = process.argv.slice(2);
const file = given ? readFileSync(given) : Buffer.from(await (await fetch(HEIGHTS_URL)).arrayBuffer());
const { data, info } = await sharp(file, { limitInputPixels: false }).toColourspace('grey16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
const counts = new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2);
const { width: around, height: rows, channels } = info;
if (around !== 360 * PER_DEGREE) throw new Error(`Expected ${360 * PER_DEGREE} columns, got ${around}`);
const heightAt = (column, row) => metresOf(counts[(row * around + ((column + around) % around)) * channels]);

let [lowest, highest] = [Infinity, -Infinity];
for (let k = 0; k < counts.length; k += channels) { lowest = Math.min(lowest, counts[k]); highest = Math.max(highest, counts[k]); }
// LOLA found -9.1 km in Antoniadi crater and +10.8 km on the far side
console.log(`[MOON] ${around} x ${rows}, from ${metresOf(lowest)} to ${metresOf(highest)} m`);
if (metresOf(lowest) > -8_500 || metresOf(highest) < 10_000) throw new Error('These are not the heights of the Moon');

const columns = 2 * HALF_SPAN * PER_DEGREE;
const firstColumn = around / 2 - HALF_SPAN * PER_DEGREE;
const pictures = Object.fromEntries(['slope-east', 'slope-north', 'horizon-east', 'horizon-west'].map(name => [name, Buffer.alloc(columns * rows)]));
const step = (rad * RADIUS) / PER_DEGREE; // metres from row to row

/** Sine of the angle to the horizon in one direction, with the curve of the ground. */
function horizonAngle(column, row, direction, metresAcross) {
  const here = heightAt(column, row);
  let steepest = 0;
  for (let k = 1; k * metresAcross < FARTHEST_SHADOW; k += k < 24 ? 1 : 3) {
    const away = k * metresAcross;
    const rise = heightAt(column + direction * k, row) - here - (away * away) / (2 * RADIUS);
    steepest = Math.max(steepest, rise / away);
  }
  return Math.atan(steepest) / rad;
}

for (let row = 0; row < rows; row++) {
  const latitude = 90 - (row + 0.5) / PER_DEGREE;
  // Close to the poles the columns run together
  const reach = Math.min(8, Math.max(1, Math.round(1 / Math.cos(latitude * rad))));
  const metresAcross = step * Math.cos(latitude * rad);
  for (let k = 0; k < columns; k++) {
    const column = firstColumn + k;
    const at = row * columns + k;
    const eastward = (heightAt(column + reach, row) - heightAt(column - reach, row)) / (2 * reach * metresAcross);
    const northward = (heightAt(column, Math.max(0, row - 1)) - heightAt(column, Math.min(rows - 1, row + 1))) / (2 * step);
    pictures['slope-east'][at] = Math.round(127.5 + 127.5 * (eastward / Math.hypot(1, eastward)));
    pictures['slope-north'][at] = Math.round(127.5 + 127.5 * (northward / Math.hypot(1, northward)));
    pictures['horizon-east'][at] = Math.round(255 * Math.sqrt(Math.min(1, horizonAngle(column, row, 1, metresAcross * reach) / 45)));
    pictures['horizon-west'][at] = Math.round(255 * Math.sqrt(Math.min(1, horizonAngle(column, row, -1, metresAcross * reach) / 45)));
  }
}

mkdirSync(OUT_DIR, { recursive: true });
await Promise.all(Object.entries(pictures).map(async ([name, pixels]) => {
  const out = resolve(OUT_DIR, `moon-${name}.webp`);
  await sharp(pixels, { raw: { width: columns, height: rows, channels: 1 } }).webp({ quality: name.startsWith('slope') ? 82 : 74, effort: 6 }).toFile(out);
  console.log(`[MOON] ${out} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
}));
