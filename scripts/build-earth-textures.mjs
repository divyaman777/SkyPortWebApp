#!/usr/bin/env node
/**
 * Bakes the realistic Earth's maps from NASA GIBS imagery (public domain).
 *
 * Output in public/textures/, each at 4096 and 2048 px wide:
 *   earth-day-*.jpg    Blue Marble Next Generation, cloud-free
 *   earth-masks-*.jpg  three data channels in one image:
 *                        R = city lights, G = water, B = fallback clouds
 *
 * Usage: node scripts/build-earth-textures.mjs
 */

import { mkdirSync, statSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { closeDateLine, DATE_LINE_SHARE, extractCloudMask } from '../lib/cloud-mask.mjs';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'textures');
const WIDTH = 4096;
const HEIGHT = 2048;
const SMALL_WIDTH = 2048;

const GIBS_WMS =
  'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi' +
  '?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180' +
  `&WIDTH=${WIDTH}&HEIGHT=${HEIGHT}`;

// Each pole is in darkness for half the year, so the fallback cloud map joins
// a June mosaic (lit north) to a December one (lit south).
const CLOUD_DATE_NORTH = '2025-06-15';
const CLOUD_DATE_SOUTH = '2025-12-15';
const CLOUD_LAYER = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';

async function fetchRgba(layer, format, time) {
  const url = `${GIBS_WMS}&LAYERS=${layer}&FORMAT=image/${format}${time ? `&TIME=${time}` : ''}`;
  const res = await fetch(url);
  if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`GIBS returned ${res.status} (${res.headers.get('content-type')}) for ${layer}`);
  }
  console.log(`  ${layer}${time ? ` ${time}` : ''}`);
  return sharp(Buffer.from(await res.arrayBuffer())).ensureAlpha().raw().toBuffer();
}

/** The clouds of a day, without the hard edge its mosaic has at the date line. */
async function fetchClouds(date, ground) {
  const dayBefore = new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);
  const [mask, maskBefore] = (await Promise.all([date, dayBefore].map(day => fetchRgba(CLOUD_LAYER, 'jpeg', day))))
    .map(photo => extractCloudMask(photo, ground, null).mask);
  const stripWidth = WIDTH * DATE_LINE_SHARE;
  const strip = new Uint8Array(stripWidth * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) strip.set(maskBefore.subarray(y * WIDTH, y * WIDTH + stripWidth), y * stripWidth);
  closeDateLine(mask, strip, WIDTH, stripWidth);
  return mask;
}

/** Black Marble tints moonlit land blue; city lights are the warm excess. */
function cityLight(r, g, b) {
  const warm = Math.max(0, (r + g) / 2 - b * 0.82 - 10);
  return Math.min(255, 255 * Math.pow(warm / 130, 0.7)); // lift small towns
}

/** Open water is dark and blue-dominant in Blue Marble; ice is bright. */
function waterAmount(r, g, b) {
  if (r > 90) return 0;
  const blueExcess = b - Math.max(r, g * 0.95);
  return Math.max(0, Math.min(255, (blueExcess - 2) * 36));
}

async function writeBothSizes(raw, name, options) {
  for (const width of [WIDTH, SMALL_WIDTH]) {
    const file = resolve(OUT_DIR, `${name}-${width / 1024}k.jpg`);
    await sharp(raw, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
      .resize(width, width / 2)
      .jpeg({ mozjpeg: true, ...options })
      .toFile(file);
    console.log(`  wrote ${name}-${width / 1024}k.jpg (${(statSync(file).size / 1024).toFixed(0)} KB)`);
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log('[EARTH] Fetching NASA GIBS imagery...');
  const [day, night] = await Promise.all([
    fetchRgba('BlueMarble_NextGeneration', 'jpeg', '2004-08-01'),
    fetchRgba('VIIRS_Black_Marble', 'png', '2016-01-01'),
  ]);
  const [north, south] = await Promise.all([CLOUD_DATE_NORTH, CLOUD_DATE_SOUTH].map(date => fetchClouds(date, day)));

  const dayRgb = Buffer.alloc(WIDTH * HEIGHT * 3);
  const masks = Buffer.alloc(WIDTH * HEIGHT * 3);
  for (let y = 0; y < HEIGHT; y++) {
    // Cross-fade the two cloud mosaics over the tropics
    const southShare = Math.max(0, Math.min(1, (y / HEIGHT - 0.42) / 0.16));
    for (let x = 0; x < WIDTH; x++) {
      const i = y * WIDTH + x;
      const [r, g, b] = [day[i * 4], day[i * 4 + 1], day[i * 4 + 2]];
      dayRgb.set([r, g, b], i * 3);
      masks[i * 3] = cityLight(night[i * 4], night[i * 4 + 1], night[i * 4 + 2]);
      masks[i * 3 + 1] = waterAmount(r, g, b);
      masks[i * 3 + 2] = north[i] * (1 - southShare) + south[i] * southShare;
    }
  }

  await writeBothSizes(dayRgb, 'earth-day', { quality: 80 });
  // 4:4:4 keeps the three unrelated channels from bleeding into each other
  await writeBothSizes(masks, 'earth-masks', { quality: 68, chromaSubsampling: '4:4:4' });
}

main().catch(err => {
  console.error('[EARTH] Fatal error:', err.message);
  process.exit(1);
});
