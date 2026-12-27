#!/usr/bin/env node
/**
 * Bakes the night sky from real catalogues (both public domain):
 *   public/data/stars.bin          Yale Bright Star Catalogue, 5th ed. (~9,100 stars)
 *   public/textures/milkyway-2k.jpg NASA SVS Deep Star Maps 2020 (diffuse Milky Way)
 *   public/textures/cinema/milkyway-6k.webp the same, sharper
 *
 * stars.bin is little-endian Float32, 5 values per star, brightest first:
 *   x, y, z  unit vector, equatorial J2000 (ECI axes)
 *   mag      visual magnitude
 *   bv       B-V colour index
 *
 * Usage: node scripts/build-sky.mjs
 */

import { mkdirSync, writeFileSync, statSync } from 'fs';
import { basename, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { gunzipSync } from 'zlib';
import sharp from 'sharp';
import { DataUtils } from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const STAR_CATALOGUE_URL = 'http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz';
const STAR_MAPS = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851';
const MILKY_WAY_URL = `${STAR_MAPS}/milkyway_2020_4k.exr`;
const SHARP_MILKY_WAY_URL = `${STAR_MAPS}/milkyway_2020_8k.exr`;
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

/** The diffuse Milky Way as an sRGB picture, north up. Only the galactic core approaches white. */
async function developMilkyWay(url, width, whiteQuantile) {
  const file = await download(url);
  const exr = new EXRLoader().parse(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
  );
  const channels = exr.data.length / (exr.width * exr.height);
  const block = exr.width / width;
  const height = width / 2;
  const linear = new Float32Array(width * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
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
        linear[(y * width + x) * 3 + c] = sum / (block * block);
      }
    }
  }

  const white = linear.slice().sort()[Math.floor(linear.length * whiteQuantile)];
  const pixels = Buffer.alloc(linear.length);
  for (let i = 0; i < linear.length; i++) {
    pixels[i] = Math.round(255 * Math.pow(Math.min(1, linear[i] / white), 1 / 2.2));
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } });
}

const report = file => console.log(`[SKY] ${basename(file)} (${(statSync(file).size / 1024).toFixed(0)} KB)`);

/** Behind the globe. */
async function buildMilkyWay() {
  const out = resolve(PUBLIC_DIR, 'textures', 'milkyway-2k.jpg');
  const picture = await developMilkyWay(MILKY_WAY_URL, MILKY_WAY_WIDTH, 0.9995);
  await picture.jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  report(out);
}

/** For the posters, which show a small part of it at the full height of a phone. */
async function buildSharpMilkyWay() {
  const out = resolve(PUBLIC_DIR, 'textures', 'cinema', 'milkyway-6k.webp');
  const picture = await developMilkyWay(SHARP_MILKY_WAY_URL, 8192, 0.9998);
  await picture.resize(6144, 3072).webp({ quality: 72, effort: 5 }).toFile(out);
  report(out);
}

async function main() {
  mkdirSync(resolve(PUBLIC_DIR, 'data'), { recursive: true });
  mkdirSync(resolve(PUBLIC_DIR, 'textures', 'cinema'), { recursive: true });
  await Promise.all([buildStars(), buildMilkyWay(), buildSharpMilkyWay()]);
}

main().catch(err => {
  console.error('[SKY] Fatal error:', err.message);
  process.exit(1);
});
