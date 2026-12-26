#!/usr/bin/env node
/**
 * Bakes what the app needs to show nebulae in 3D.
 *
 * Output per nebula:
 *   public/textures/deep-sky/<id>-gas.webp    the photo without its stars
 *   public/textures/deep-sky/<id>-depth.webp  four small maps side by side, see DEPTH_TILES
 *   public/data/deep-sky/<id>.stars           the photo's stars, each at its own distance
 *   lib/solar/clouds.json                     size and style of each cloud
 *
 * Usage: node scripts/build-deep-sky-3d.mjs <download-dir> <gaia-dir> [id ...]
 *   Photos and star lists already there are not fetched again.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { CLOUDS } from './deep-sky/clouds.mjs';
import { readStars } from './deep-sky/gaia.mjs';
import { OBJECTS } from './deep-sky/objects.mjs';
import { placeInPhoto, placeOnSky, preparePhoto, WHOLE } from './deep-sky/photo.mjs';
import { photoFile } from './deep-sky/sources.mjs';
import { Picture, removeStars } from './deep-sky/starless.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEXTURES = resolve(ROOT, 'public', 'textures', 'deep-sky');
const DATA = resolve(ROOT, 'public', 'data', 'deep-sky');
const CLOUDS_FILE = resolve(ROOT, 'lib', 'solar', 'clouds.json');
const measured = JSON.parse(readFileSync(resolve(ROOT, 'scripts', 'deep-sky', 'measured.json'), 'utf8'));
const [downloadDir, gaiaDir, ...only] = process.argv.slice(2);
if (!gaiaDir) throw new Error('Usage: node scripts/build-deep-sky-3d.mjs <download-dir> <gaia-dir> [id ...]');

const GAS_PX = 1400;
const MAP_PX = 192;
const TILES = 4; // DEPTH_TILES in components/solar/deep-sky-3d/gas-volume.ts
const RADIANS = Math.PI / 180;
const LY_PER_PARSEC = 3.26156;
const [MOST_STARS, CROWD] = [5000, 16000];
const [BYTES_PER_STAR, PLACE_SCALE] = [12, 16000]; // also in components/solar/deep-sky-3d/photo-stars.tsx
const TELLING = 0.15; // a distance less certain than this says nothing about a cloud
const FLUX_STEPS = 24; // per factor of 10, from 0.01 up

const toLinear = value => { const s = value / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lightOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const byte = value => Math.min(255, Math.max(0, Math.round(value)));

const brighter = (a, b) => a > b;
const darker = (a, b) => a < b;

/** Each pixel takes the brightest (or darkest) colour within reach, across and then down. */
function spreadExtreme(source, { width, height }, reach, better) {
  const sweep = (from, stepX, stepY) => {
    const to = Buffer.alloc(from.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let [best, at] = [null, 0];
        for (let k = -reach; k <= reach; k++) {
          const [i, j] = [x + k * stepX, y + k * stepY];
          if (i < 0 || j < 0 || i >= width || j >= height) continue;
          const p = (j * width + i) * 3;
          const light = lightOf(from[p], from[p + 1], from[p + 2]);
          if (best === null || better(light, best)) [best, at] = [light, p];
        }
        from.copy(to, (y * width + x) * 3, at, at + 3);
      }
    }
    return to;
  };
  return sweep(sweep(source, 1, 0), 0, 1);
}

/** The gas as it would look without the dark clouds: the brighter light around them, closed over. */
function withoutDust(map, size) {
  const reach = Math.round(size.width * 0.055);
  const closed = spreadExtreme(spreadExtreme(map, size, reach, brighter), size, reach, darker);
  return sharp(closed, { raw: { ...size, channels: 3 } }).blur(reach * 0.45).raw().toBuffer();
}

/** The smooth part of the light, nowhere brighter than the photo. */
function hazeOf(map, size, isSmooth) {
  const reach = Math.max(1, Math.round(size.width * (isSmooth ? 0.006 : 0.03)));
  return sharp(spreadExtreme(map, size, reach, darker), { raw: { ...size, channels: 3 } }).blur(reach * 0.5).raw().toBuffer();
}

const AROUND = 24;

/** Fills a disc of the photo with what surrounds it. */
function paintOver({ data, width, height }, { x, y, radius }) {
  const rim = Array.from({ length: AROUND }, (_, k) => {
    const angle = (k / AROUND) * 2 * Math.PI;
    const [i, j] = [Math.round(x + Math.cos(angle) * radius * 1.06), Math.round(y + Math.sin(angle) * radius * 1.06)];
    return { i, j, p: (j * width + i) * 3 };
  }).filter(({ i, j }) => i >= 0 && j >= 0 && i < width && j < height);
  for (let j = Math.max(0, Math.floor(y - radius)); j <= Math.min(height - 1, y + radius); j++) {
    for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(width - 1, x + radius); i++) {
      const share = Math.min(1, (1 - Math.hypot(i - x, j - y) / radius) * 6);
      if (share <= 0) continue;
      const weights = rim.map(point => 1 / ((point.i - i) ** 2 + (point.j - j) ** 2 + 1));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      for (let c = 0; c < 3; c++) {
        const p = (j * width + i) * 3 + c;
        const around = rim.reduce((sum, point, k) => sum + data[point.p + c] * weights[k], 0) / total;
        data[p] += (around - data[p]) * share;
      }
    }
  }
}

async function glowOf(photo, width, height) {
  const size = { width: Math.round(width / 8), height: Math.round(height / 8) };
  const map = await photo.clone().resize(size.width, size.height, { fit: 'fill' }).raw().toBuffer();
  const glow = await sharp(await hazeOf(map, size), { raw: { ...size, channels: 3 } }).blur(5).resize(width, height, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer();
  return sharp(glow, { raw: { width, height, channels: 3 } });
}

async function bakeDepth(gas, { depth, at: depthAt, isSmooth }, aspect) {
  const [width, height] = [Math.round(MAP_PX / Math.max(1, aspect)), Math.round(MAP_PX * Math.min(1, aspect))];
  const smooth = await gas.clone().resize(width, height, { fit: 'fill' }).blur(4).raw().toBuffer();
  const map = await gas.clone().resize(width, height, { fit: 'fill' }).blur(1.2).raw().toBuffer();
  const [unveiled, haze] = await Promise.all([withoutDust(map, { width, height }), hazeOf(map, { width, height }, isSmooth)]);
  const light = Float32Array.from({ length: width * height }, (_, i) => lightOf(...[0, 1, 2].map(c => toLinear(smooth[i * 3 + c]))));
  const brightest = [...light].sort((a, b) => b - a)[Math.round(light.length * 0.002)];
  const out = Buffer.alloc(width * TILES * height * 3);
  const signed = z => byte((z / depth) * 127.5 + 127.5);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const k = j * width + i;
      const point = { x: ((i + 0.5) / width) * 2 - 1, y: (1 - ((j + 0.5) / height) * 2) * aspect, light: Math.min(light[k], brightest), brightest };
      const { front, back, share, haze: hazeDepth, dust = 0, darkness = 0 } = depthAt(point);
      const tiles = [
        [signed(front), signed(back), byte(share * 255)],
        [byte((hazeDepth / depth) * 255), signed(dust), byte(darkness * 255)],
        [...unveiled.subarray(k * 3, k * 3 + 3)],
        [...haze.subarray(k * 3, k * 3 + 3)],
      ];
      tiles.forEach((tile, t) => tile.forEach((value, c) => { out[(j * width * TILES + t * width + i) * 3 + c] = value; }));
    }
  }
  return sharp(out, { raw: { width: width * TILES, height, channels: 3 } });
}

/** Repeatable, so that a rebuild gives the same file. */
function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where a star stands, in half photo widths towards Earth.
 *
 * Where Gaia's error is small next to the object, its distance is used as it is.
 * Where it is not, a star that agrees with being in the object is put into it at
 * a likely depth. All others stand at their own distance, before or behind.
 */
function standAt(star, { distance, halfWidthLy, likelyDepth, isCrowd, thinnest }, random) {
  const known = star.distance ? star.distance * LY_PER_PARSEC : null;
  const slack = known ? ((star.farthest - star.nearest) / 2) * LY_PER_PARSEC : Infinity;
  if (slack < thinnest * halfWidthLy) return { z: (distance - known) / halfWidthLy, isInside: Math.abs(known - distance) < 2 * halfWidthLy };
  const agrees = known === null || Math.abs(known - distance) < Math.max(2 * slack, halfWidthLy);
  if (isCrowd || known === null || (agrees && slack < distance * TELLING)) return { z: likelyDepth(star, random), isInside: known !== null || isCrowd };
  return { z: (distance - known) / halfWidthLy, isInside: false };
}

/** Light-years. */
const halfWidthOf = ({ width, distance }) => Math.tan((width / 120) * RADIANS) * distance;

function bakeStars(seen, object, cloud, depthAt, { width, height }) {
  const chosen = seen
    .map(star => ({ ...star, x: ((star.x + 0.5) / width) * 2 - 1, y: (1 - ((star.y + 0.5) / height) * 2) * (height / width), flux: lightOf(...star.colour) }))
    .sort((a, b) => b.flux - a.flux).slice(0, cloud.crowd ? CROWD : MOST_STARS);
  const random = randomFrom(object.id.length * 7919 + Math.round(object.ra * 1000));
  const within = {
    distance: object.distance,
    halfWidthLy: halfWidthOf(object),
    isCrowd: Boolean(cloud.crowd),
    thinnest: cloud.crowd ? 0 : 0.3,
    likelyDepth: cloud.crowd?.(chosen) ?? ((place, chance) => {
      const { front, haze } = depthAt({ ...place, light: 0.2, brightest: 1 });
      return front + (chance() + chance() + chance() - 1) * Math.max(haze, 0.12); // in front of the glowing skin rather than behind it
    }),
  };
  const out = Buffer.alloc(chosen.length * BYTES_PER_STAR);
  let inside = 0;
  chosen.forEach((star, k) => {
    const { z, isInside } = standAt(star, within, random);
    if (isInside) inside++;
    const [red, green, blue] = star.colour;
    const colour = [red, Math.min(green, Math.max(red, blue)), blue]; // no star is green: that is the edge of a colour filter
    const top = Math.max(...colour, 1e-6);
    const at = k * BYTES_PER_STAR;
    out.writeInt16LE(Math.round(star.x * PLACE_SCALE), at);
    out.writeInt16LE(Math.round(star.y * PLACE_SCALE), at + 2);
    out.writeFloatLE(z, at + 4);
    colour.forEach((value, c) => { out[at + 8 + c] = byte((value / top) * 255); });
    out[at + 11] = byte((Math.log10(star.flux) + 2) * FLUX_STEPS);
  });
  return { out, count: chosen.length, inside, halfWidthLy: within.halfWidthLy };
}

/** Directions and places as papers give them, on this photo. */
const chartOf = (object, aspect) => ({
  /** Degrees anticlockwise from "right" of a direction given as degrees from north towards east. */
  direction: fromNorth => 90 + object.north + fromNorth,
  place: (ra, dec) => {
    const { u, v } = placeInPhoto({ ra, dec }, object);
    return [u * 2 - 1, (1 - v * 2) * aspect];
  },
  /** Half photo widths per arcminute. */
  arcminute: 2 / object.width,
  /** Half photo widths per parsec and per thousand of them, at the object's distance. */
  parsec: LY_PER_PARSEC / halfWidthOf(object),
  kiloparsec: (1000 * LY_PER_PARSEC) / halfWidthOf(object),
});

mkdirSync(DATA, { recursive: true });
const baked = {};
for (const [id, describe] of Object.entries(CLOUDS)) {
  if (only.length > 0 && !only.includes(id)) continue;
  const { photo, crop = WHOLE, ...about } = OBJECTS.find(object => object.id === id);
  const object = { ...about, ...placeOnSky(measured[photo], crop) };
  const prepared = await preparePhoto(await photoFile(downloadDir, photo), crop);
  const chart = chartOf(object, object.height / object.width);
  const cloud = describe(chart);
  const depthAt = cloud.at;
  const { data, info } = await prepared.resize(GAS_PX, GAS_PX, { fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const stars = (await readStars(gaiaDir, object)).map(star => {
    const { u, v } = placeInPhoto(star, object);
    return { ...star, x: u * width - 0.5, y: v * height - 0.5 };
  });
  const { gas, stars: found } = removeStars(Picture.from(data, width, height), stars);
  const discs = (cloud.leaveOut ?? []).map(({ at: [x, y], radius }) => ({ x: ((x + 1) / 2) * width, y: ((1 - (y * width) / height) / 2) * height, radius: (radius * width) / 2 }));
  discs.forEach(disc => paintOver(gas, disc));
  const seen = found.filter(star => discs.every(({ x, y, radius }) => Math.hypot(star.x - x, star.y - y) > radius));
  const starless = sharp(Buffer.from(Uint8ClampedArray.from(gas.data)), { raw: { width, height, channels: 3 } });
  // In a crowd what is left between the stars is only the glow of fainter ones
  const gasPhoto = cloud.crowd ? await glowOf(starless, width, height) : starless;
  const { size } = await gasPhoto.clone().webp({ quality: 82, effort: 6 }).toFile(resolve(TEXTURES, `${id}-gas.webp`));
  await (await bakeDepth(gasPhoto, cloud, height / width)).webp({ lossless: true, effort: 6 }).toFile(resolve(TEXTURES, `${id}-depth.webp`));
  const { out, count, inside, halfWidthLy } = bakeStars(seen, object, cloud, depthAt, { width, height });
  writeFileSync(resolve(DATA, `${id}.stars`), out);
  const { depth, relief, fade, isDouble = false, isShell = false, shells, disc, basis, why, source } = cloud;
  baked[id] = { aspect: Number((height / width).toFixed(4)), depth, relief, fade, isDouble, isShell, ...(shells && { shells }), ...(disc && { disc: { lean: disc.lean, long: Number(disc.long.toFixed(2)), nearSide: disc.nearSide } }), basis, why, source };
  console.log(`${id.padEnd(10)} ${(size / 1024).toFixed(0)} KB, ${count} stars (${inside} in it), half width ${halfWidthLy.toFixed(1)} light-years`);
}
// Read only now, because several of these may run at once
const before = existsSync(CLOUDS_FILE) ? JSON.parse(readFileSync(CLOUDS_FILE, 'utf8')) : {};
const clouds = Object.fromEntries(Object.keys(CLOUDS).flatMap(id => ((baked[id] ?? before[id]) ? [[id, baked[id] ?? before[id]]] : [])));
writeFileSync(CLOUDS_FILE, `${JSON.stringify(clouds, null, 1)}\n`);
