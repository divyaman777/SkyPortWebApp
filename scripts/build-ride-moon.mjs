#!/usr/bin/env node
/**
 * Bakes the two strips of the Moon that the ride "Take me to space" flies over:
 * the land at the eastern and the western edge of its disc, where the Earth
 * stands low over the horizon. Heights: SLDEM2015 (LRO's laser altimeter and
 * Kaguya's cameras), 118 m apart. Colours: LRO's wide camera.
 *
 * The Sun always stands over the Moon's equator, give or take 1.6 degrees. So
 * light and shadow on these strips need no more than three pictures: how steep
 * the land is from west to east, and how high the horizon is to either side.
 *
 * Output, for east and west: public/textures/ride/moon-<side>-{slope,slope-half,horizon-east,horizon-west,colour}.webp
 *                            public/data/ride/moon-<side>.heights (gzip of Int16, metres / 2, row by row from the north)
 *
 * Usage: npm run build-ride-moon -- <download-dir> [east|west]     (about 0.6 GB for each side)
 */

import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import sharp from 'sharp';
import { MOON_STRIP } from '../lib/ride/moon-strip.mjs';
import { fetchBytes, openTiff } from './landing/geotiff.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
const TEXTURES = resolve(ROOT, 'public/textures/ride');
const DATA = resolve(ROOT, 'public/data/ride');
const [downloadDir, only] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: node scripts/build-ride-moon.mjs <download-dir> [east|west]');
[TEXTURES, DATA].forEach(dir => mkdirSync(dir, { recursive: true }));

const SLDEM = 'https://pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/sldem2015/tiles/float_img';
const PER_DEGREE = 256;
const FILE_COLUMNS = 120 * PER_DEGREE;
const COLOUR = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_poles_16k.tif';
const RADIUS = 1_737_400;
const { lonSpan, latSpan, columns, rows, meshColumns, meshRows, heightStep } = MOON_STRIP;
const MARGIN = 2; // degrees to either side, whose mountains can cast shadows into the strip
const FARTHEST_SHADOW = 60_000; // metres
const SHADOW_STEP = 4; // shadows are soft enough for every fourth point
const rad = degrees => (degrees * Math.PI) / 180;

const FILES = { east: { from: 0, name: '000_120' }, west: { from: 240, name: '240_360' } };

/** Heights in metres of the strip and its margins, `columns` for `lonSpan` degrees. */
async function readHeights(side) {
  const { from, name } = FILES[side];
  const west = MOON_STRIP[side] - lonSpan / 2 - MARGIN;
  const wide = Math.round((columns * (lonSpan + 2 * MARGIN)) / lonSpan);
  const heights = new Float32Array(wide * rows);
  const halfRows = Math.ceil((latSpan / 2) * PER_DEGREE) + 2;
  const load = async (file, firstRow) => {
    const bytes = await fetchBytes(`${SLDEM}/${file}`, firstRow * FILE_COLUMNS * 4, halfRows * FILE_COLUMNS * 4, resolve(downloadDir, side));
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  };
  const [north, south] = await Promise.all([
    load(`sldem2015_256_0n_60n_${name}_float.img`, 60 * PER_DEGREE - halfRows), load(`sldem2015_256_60s_0s_${name}_float.img`, 0),
  ]);
  // Row 0 of `north` is halfRows above the equator; `south` goes on from the equator
  const at = (row, column) => (row < halfRows ? north[row * FILE_COLUMNS + column] : south[(row - halfRows) * FILE_COLUMNS + column]) * 1000;
  const [stepX, stepY] = [((lonSpan + 2 * MARGIN) * PER_DEGREE) / wide, (latSpan * PER_DEGREE) / rows];
  for (let row = 0; row < rows; row++) {
    const y = halfRows - (latSpan / 2) * PER_DEGREE + (row + 0.5) * stepY - 0.5;
    for (let column = 0; column < wide; column++) {
      const x = (west - from) * PER_DEGREE + (column + 0.5) * stepX - 0.5;
      heights[row * wide + column] = average(at, x, y, stepX, stepY);
    }
  }
  return { heights, wide, margin: (wide - columns) / 2 };
}

/** Mean of the four measured points around a place that is about two points wide. */
function average(at, x, y, stepX, stepY) {
  let sum = 0;
  for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const [px, py] = [x + dx * stepX, y + dy * stepY];
    const [column, row] = [Math.floor(px), Math.floor(py)];
    const [u, v] = [px - column, py - row];
    sum += (at(row, column) * (1 - u) + at(row, column + 1) * u) * (1 - v) + (at(row + 1, column) * (1 - u) + at(row + 1, column + 1) * u) * v;
  }
  return sum / 4;
}

const metresPerColumn = row => rad(lonSpan / columns) * RADIUS * Math.cos(rad(latSpan / 2 - ((row + 0.5) / rows) * latSpan));

/** Sine of the slope from west to east as 0 to 255; 127.5 is level. */
function slopes({ heights, wide, margin }) {
  const out = Buffer.alloc(columns * rows);
  for (let row = 0; row < rows; row++) {
    const width = metresPerColumn(row) * 2;
    for (let column = 0; column < columns; column++) {
      const k = row * wide + column + margin;
      const rise = (heights[k + 1] - heights[k - 1]) / width;
      out[row * columns + column] = Math.round(127.5 + 127.5 * (rise / Math.hypot(1, rise)));
    }
  }
  return out;
}

/** How high the horizon stands to one side: 0 to 255 for 0 to 45 degrees. */
function horizons({ heights, wide, margin }, direction) {
  const wideOut = columns / SHADOW_STEP;
  const out = Buffer.alloc(wideOut * (rows / SHADOW_STEP));
  for (let row = 0; row < rows; row += SHADOW_STEP) {
    const width = metresPerColumn(row);
    const reach = Math.floor(FARTHEST_SHADOW / width);
    for (let column = 0; column < columns; column += SHADOW_STEP) {
      const start = column + margin;
      const here = heights[row * wide + start];
      let steepest = 0;
      for (let step = 1; step <= reach; step += step < 48 ? 1 : 4) {
        const k = start + step * direction;
        if (k < 0 || k >= wide) break;
        const away = step * width;
        steepest = Math.max(steepest, (heights[row * wide + k] - here - (away * away) / (2 * RADIUS)) / away);
      }
      out[(row / SHADOW_STEP) * wideOut + column / SHADOW_STEP] = Math.min(255, Math.round((Math.atan(steepest) / (Math.PI / 4)) * 255));
    }
  }
  return out;
}

/** Each number is the difference to the one before it, which packs far smaller. */
function meshHeights({ heights, wide, margin }) {
  const out = new Int16Array(meshColumns * meshRows);
  let last = 0;
  for (let row = 0; row < meshRows; row++) {
    for (let column = 0; column < meshColumns; column++) {
      const [x, y] = [Math.round((column / (meshColumns - 1)) * (columns - 1)) + margin, Math.round((row / (meshRows - 1)) * (rows - 1))];
      const value = Math.round(heights[y * wide + x] / heightStep);
      out[row * meshColumns + column] = value - last;
      last = value;
    }
  }
  return gzipSync(Buffer.from(out.buffer), { level: 9 });
}

/** The Moon is as good as grey: its red picture stands for all three colours. */
async function colours(side) {
  const map = await openTiff(COLOUR, resolve(downloadDir, 'colour'));
  const perDegree = map.width / 360;
  const lon = ((MOON_STRIP[side] + 180) % 360) - lonSpan / 2; // the map's left edge is 180 degrees west
  const [left, top, width, height] = [lon * perDegree, (90 - latSpan / 2) * perDegree, lonSpan * perDegree, latSpan * perDegree].map(Math.round);
  const values = await map.window(left, top, width, height);
  return grey(Buffer.from(Uint8Array.from(values, value => Math.min(255, Math.max(0, Math.round(value))))), width, height);
}

const grey = (pixels, width, height) => sharp(pixels, { raw: { width, height, channels: 1 } });

for (const side of ['east', 'west'].filter(name => !only || name === only)) {
  const file = name => resolve(TEXTURES, `moon-${side}-${name}.webp`);
  const ground = await readHeights(side);
  const slope = slopes(ground);
  await grey(slope, columns, rows).webp({ quality: 74 }).toFile(file('slope'));
  await grey(slope, columns, rows).resize(columns / 2, rows / 2).webp({ quality: 80 }).toFile(file('slope-half'));
  await grey(horizons(ground, 1), columns / SHADOW_STEP, rows / SHADOW_STEP).webp({ quality: 82 }).toFile(file('horizon-east'));
  await grey(horizons(ground, -1), columns / SHADOW_STEP, rows / SHADOW_STEP).webp({ quality: 82 }).toFile(file('horizon-west'));
  await (await colours(side)).webp({ quality: 88 }).toFile(file('colour'));
  writeFileSync(resolve(DATA, `moon-${side}.heights`), meshHeights(ground));
  console.log(`${side}: done`);
}
