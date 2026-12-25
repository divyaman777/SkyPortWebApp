#!/usr/bin/env node
/**
 * Bakes the night sky from real catalogues (both public domain):
 *   public/data/stars.bin          Yale Bright Star Catalogue, 5th ed. (~9,100 stars)
 *   public/textures/milkyway-2k.jpg NASA SVS Deep Star Maps 2020 (diffuse Milky Way)
 *
 * stars.bin is little-endian Float32, 5 values per star, brightest first:
 *   x, y, z  unit vector, equatorial J2000 (ECI axes)
 *   mag      visual magnitude
 *   bv       B-V colour index
 *
 * Usage: node scripts/build-sky.mjs
 */

import { mkdirSync, writeFileSync, statSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { gunzipSync } from 'zlib';
import sharp from 'sharp';
import { DataUtils } from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const STAR_CATALOGUE_URL = 'http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz';
const MILKY_WAY_URL = 'https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_4k.exr';
const MILKY_WAY_WIDTH = 2048;

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Fixed-width BSC5 record → star, or null for the few entries with no position. */
function parseStar(line) {
  const num = (from, to) => parseFloat(line.slice(from - 1, to));
  const raDeg = (num(76, 77) + num(78, 79) / 60 + num(80, 83) / 3600) * 15;
  const decSign = line[83] === '-' ? -1 : 1;
  const decDeg = decSign * (num(85, 86) + num(87, 88) / 60 + num(89, 90) / 3600);
  const mag = num(103, 107);
  if ([raDeg, decDeg, mag].some(Number.isNaN)) return null;

  const bv = num(110, 114);
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  return {
    x: Math.cos(dec) * Math.cos(ra),
    y: Math.cos(dec) * Math.sin(ra),
    z: Math.sin(dec),
    mag,
    bv: Number.isNaN(bv) ? 0.6 : bv, // no colour measured: assume Sun-like
  };
}

async function buildStars() {
  const text = gunzipSync(await download(STAR_CATALOGUE_URL)).toString('latin1');
  const stars = text.split('\n').map(parseStar).filter(Boolean).sort((a, b) => a.mag - b.mag);
  const packed = new Float32Array(stars.flatMap(s => [s.x, s.y, s.z, s.mag, s.bv]));
  writeFileSync(resolve(PUBLIC_DIR, 'data', 'stars.bin'), Buffer.from(packed.buffer));
  console.log(`[SKY] ${stars.length} stars, brightest mag ${stars[0].mag} (${(packed.byteLength / 1024).toFixed(0)} KB)`);
}

async function buildMilkyWay() {
  const file = await download(MILKY_WAY_URL);
  const exr = new EXRLoader().parse(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
  );
  const channels = exr.data.length / (exr.width * exr.height);
  const block = exr.width / MILKY_WAY_WIDTH;
  const height = MILKY_WAY_WIDTH / 2;
  const linear = new Float32Array(MILKY_WAY_WIDTH * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < MILKY_WAY_WIDTH; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let j = 0; j < block; j++) {
          for (let i = 0; i < block; i++) {
            // EXRLoader returns rows bottom-up; store the image north-up
            const row = exr.height - 1 - (y * block + j);
            const source = (row * exr.width + x * block + i) * channels + c;
            sum += DataUtils.fromHalfFloat(exr.data[source]);
          }
        }
        linear[(y * MILKY_WAY_WIDTH + x) * 3 + c] = sum / (block * block);
      }
    }
  }

  // Scale so only the galactic core approaches white, then encode as sRGB
  const white = [...linear].sort((a, b) => a - b)[Math.floor(linear.length * 0.9995)];
  const pixels = Buffer.alloc(linear.length);
  for (let i = 0; i < linear.length; i++) {
    pixels[i] = Math.round(255 * Math.pow(Math.min(1, linear[i] / white), 1 / 2.2));
  }

  const out = resolve(PUBLIC_DIR, 'textures', 'milkyway-2k.jpg');
  await sharp(pixels, { raw: { width: MILKY_WAY_WIDTH, height, channels: 3 } })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(out);
  console.log(`[SKY] milkyway-2k.jpg (${(statSync(out).size / 1024).toFixed(0)} KB)`);
}

async function main() {
  mkdirSync(resolve(PUBLIC_DIR, 'data'), { recursive: true });
  mkdirSync(resolve(PUBLIC_DIR, 'textures'), { recursive: true });
  await Promise.all([buildStars(), buildMilkyWay()]);
}

main().catch(err => {
  console.error('[SKY] Fatal error:', err.message);
  process.exit(1);
});
