#!/usr/bin/env node
/**
 * Bakes the ground of landing places on the Moon and Mars: photos from orbit
 * draped over measured heights, in three nested squares that reach the horizon.
 * The middle one is moved sideways where the photos end close to the place.
 *
 * Output, for each place in landing/sites.mjs:
 *   public/textures/landing/<id>-<square>.webp
 *   public/data/landing/<id>.heights   gzip of Int16, see `packHeights`
 *   public/data/landing/<id>.json      squares, light and credits
 *   lib/landing/places.json            the list of places that have been baked
 *
 * Usage: npm run build-landing-ground -- <download-dir> [ids ...]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import sharp from 'sharp';
import { bearingOf, earthInSky } from '../lib/landing/bearings.ts';
import { openHirise } from './landing/hirise.mjs';
import { openLroc } from './landing/lroc.mjs';
import { LANDING_SITES } from './landing/sites.mjs';
import { photoMap, WORLDS } from './landing/wide-area.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
const TEXTURES = resolve(ROOT, 'public/textures/landing');
const DATA = resolve(ROOT, 'public/data/landing');
const [downloadDir, ...only] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: npx vite-node scripts/build-landing-ground.mjs <download-dir> [ids ...]');
[TEXTURES, DATA].forEach(dir => mkdirSync(dir, { recursive: true }));

const landed = new Map(JSON.parse(readFileSync(resolve(ROOT, 'scripts/solar/landed-facts.json'), 'utf8')).map(craft => [craft.id, craft]));

/** `cells` along each side; each square covers whole cells of the one before. `step` is the height unit in metres. */
const SQUARES = [
  { name: 'wide', size: 65_536, cells: 256, pixels: 512, step: 1 },
  { name: 'far', size: 4096, cells: 256, pixels: 2048, step: 0.1 },
  { name: 'near', size: 512, cells: 256, pixels: 1024, step: 0.02 },
];
const NO_DATA = -1e30;
const [SUN_RADIUS_KM, EARTH_RADIUS_KM] = [695_700, 6371];
const rad = degrees => (degrees * Math.PI) / 180;

// ─── Places ──────────────────────────────────────────────────

/** Metres east and north along the ground → latitude and longitude. */
function placeAt({ lat, lon }, radius, east, north) {
  const angle = Math.hypot(east, north) / radius;
  if (angle === 0) return [lat, lon];
  const bearing = Math.atan2(east, north);
  const latitude = Math.asin(Math.sin(rad(lat)) * Math.cos(angle) + Math.cos(rad(lat)) * Math.sin(angle) * Math.cos(bearing));
  const turn = Math.atan2(Math.sin(bearing) * Math.sin(angle) * Math.cos(rad(lat)), Math.cos(angle) - Math.sin(rad(lat)) * Math.sin(latitude));
  return [(latitude * 180) / Math.PI, lon + (turn * 180) / Math.PI];
}

/** The other way round, for craft near the origin. */
function offsetFrom(origin, radius, { lat, lon }) {
  const turn = rad(((lon - origin.lon + 540) % 360) - 180);
  return [turn * Math.cos(rad((lat + origin.lat) / 2)) * radius, rad(lat - origin.lat) * radius];
}

// ─── Reading maps at the points of a square ──────────────────

const isValue = value => Number.isFinite(value) && value > NO_DATA;

/**
 * The map's values at `side` x `side` points: rows from north to south. NaN where it has none.
 * `isBlank` tells apart the edge of a photo, which is stored as black.
 */
async function sampleMap(map, { origin, radius, size, side, isPixels, shift: [east, north] }, isBlank = () => false) {
  const [step, start] = isPixels ? [size / side, 0.5] : [size / (side - 1), 0];
  const points = new Float64Array(side * side * 2);
  const [low, high] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  let around = 0;
  for (let k = 0; k < side * side; k++) {
    const [column, row] = [k % side, Math.floor(k / side)];
    const [x, y] = map.locate(...placeAt(origin, radius, east - size / 2 + (column + start) * step, north + size / 2 - (row + start) * step));
    // Maps of a whole world begin again where they end
    if (k === 0) around = x;
    const near = map.isAround ? x - Math.round((x - around) / map.width) * map.width : x;
    points[k * 2] = near;
    points[k * 2 + 1] = y;
    low[0] = Math.min(low[0], near); low[1] = Math.min(low[1], y);
    high[0] = Math.max(high[0], near); high[1] = Math.max(high[1], y);
  }
  const [left, top] = low.map(Math.floor);
  const [columns, rows] = [Math.ceil(high[0]) - left + 2, Math.ceil(high[1]) - top + 2];
  const window = await map.window(left, top, columns, rows);
  const bands = map.bands ?? 1;
  const out = new Float32Array(side * side * bands);
  for (let k = 0; k < side * side; k++) {
    const [x, y] = [points[k * 2] - left, points[k * 2 + 1] - top];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - column, y - row];
    for (let band = 0; band < bands; band++) {
      const at = (r, c) => window[(r * columns + c) * bands + band];
      const corners = [at(row, column), at(row, column + 1), at(row + 1, column), at(row + 1, column + 1)];
      out[k * bands + band] = corners.every(value => isValue(value) && !isBlank(value))
        ? (corners[0] * (1 - u) + corners[1] * u) * (1 - v) + (corners[2] * (1 - u) + corners[3] * u) * v : NaN;
    }
  }
  return out;
}

/** A grid of `side` points read at any place, given in metres from the landing place. */
function reader(grid, size, side, [east0, north0] = [0, 0]) {
  return (e, n) => {
    const [east, north] = [e - east0, n - north0];
    const clamp = value => Math.min(side - 1.0001, Math.max(0, value));
    const [x, y] = [clamp(((east + size / 2) / size) * (side - 1)), clamp(((size / 2 - north) / size) * (side - 1))];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - column, y - row];
    const at = (r, c) => grid[r * side + c];
    return (at(row, column) * (1 - u) + at(row, column + 1) * u) * (1 - v) + (at(row + 1, column) * (1 - u) + at(row + 1, column + 1) * u) * v;
  };
}

// ─── Heights ─────────────────────────────────────────────────

const BLEND = 0.12; // share of a square, along its edge, where it passes into the wider one
const smooth = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** 0 inside a square, 1 on its edge. */
function edgeShare(column, row, side) {
  const half = (side - 1) / 2;
  return smooth((Math.max(Math.abs(column - half), Math.abs(row - half)) / half - 1 + BLEND) / BLEND);
}

/** Fills gaps from the wider square and joins the two along the edge, so that no crack or step shows. */
function joinToWider(grid, side, size, [east, north], widerAt) {
  let [sum, count] = [0, 0];
  const place = k => [east - size / 2 + ((k % side) / (side - 1)) * size, north + size / 2 - (Math.floor(k / side) / (side - 1)) * size];
  grid.forEach((height, k) => { if (isValue(height)) { sum += height - widerAt(...place(k)); count++; } });
  if (count < grid.length / 4) throw new Error(`Only ${Math.round((count / grid.length) * 100)}% of the ${size} m square has been measured`);
  const offset = sum / count; // the two maps may disagree by a few metres
  return { offset, missing: 1 - count / grid.length, heights: grid.map((height, k) => {
    const wider = widerAt(...place(k));
    if (!isValue(height)) return wider + offset * (1 - edgeShare(k % side, Math.floor(k / side), side));
    const share = edgeShare(k % side, Math.floor(k / side), side);
    return height * (1 - share) + wider * share;
  }) };
}

/** Heights over a flat plane through the landing place: the world curves away below it. */
function aboveLevel(grid, { size, cells }, [east, north], base, radius) {
  const side = cells + 1;
  return grid.map((height, k) => {
    const [x, y] = [east - size / 2 + ((k % side) / cells) * size, north + size / 2 - (Math.floor(k / side) / cells) * size];
    return height - base - (x * x + y * y) / (2 * radius);
  });
}

/** Each number is the difference to the one on its left; the first of a row, to the first of the row above. */
function packHeights(grid, side, step) {
  const units = Array.from(grid, height => Math.round(height / step));
  return Int16Array.from(units, (value, k) => {
    const before = k === 0 ? 0 : units[k % side === 0 ? k - side : k - 1];
    const difference = value - before;
    if (Math.abs(difference) > 32767) throw new Error(`A step of ${difference * step} m does not fit`);
    return difference;
  });
}

// ─── Light ───────────────────────────────────────────────────

/** How well light from `sun` on these heights explains the photo: 1 = perfectly. */
function shadingMatch(heights, photo, side, size, sun) {
  const [a, h] = [rad(sun.azimuth), rad(sun.altitude)];
  const towards = [Math.cos(h) * Math.sin(a), Math.cos(h) * Math.cos(a), Math.sin(h)]; // east, north, up
  const cell = size / (side - 1);
  const pairs = [];
  for (let row = 2; row < side - 2; row++) {
    for (let column = 2; column < side - 2; column++) {
      const at = (r, c) => heights[r * side + c];
      const east = (at(row, column + 1) - at(row, column - 1)) / (2 * cell);
      const north = (at(row - 1, column) - at(row + 1, column)) / (2 * cell);
      const light = Math.max(0, (-east * towards[0] - north * towards[1] + towards[2]) / Math.hypot(east, north, 1));
      const seen = photo[row * side + column];
      if (isValue(light) && isValue(seen)) pairs.push([light, seen]);
    }
  }
  const mean = k => pairs.reduce((sum, pair) => sum + pair[k], 0) / pairs.length;
  const [x0, y0] = [mean(0), mean(1)];
  let [xy, xx, yy] = [0, 0, 0];
  for (const [x, y] of pairs) { xy += (x - x0) * (y - y0); xx += (x - x0) ** 2; yy += (y - y0) ** 2; }
  return xy / Math.sqrt(xx * yy);
}

// ─── Photos ──────────────────────────────────────────────────

const percentile = (values, share) => values[Math.min(values.length - 1, Math.floor(values.length * share))];

/** Grey levels of a photo → what the screen shows: the same for every square of a place. */
function toneOf(photo, darkest) {
  const sorted = Float32Array.from(photo.filter(isValue)).sort();
  const [dark, bright] = [percentile(sorted, 0.004), percentile(sorted, 0.997)];
  const lowest = darkest * 255;
  return value => ((value - dark) / (bright - dark)) * (243 - lowest) + lowest;
}

const meanOf = values => { const known = values.filter(isValue); return known.reduce((sum, value) => sum + value, 0) / known.length; };

const FADE_M = 90;

/** Where a photo ends, it fades into the wider one. */
async function fillGaps(photo, { size, pixels }, [east, north], tone, widerAt) {
  const mask = Uint8Array.from(photo, value => (isValue(value) ? 255 : 0));
  const hasGaps = mask.includes(0);
  const sigma = Math.max(0.5, (FADE_M / size) * pixels / 2);
  const soft = hasGaps ? await sharp(mask, { raw: { width: pixels, height: pixels, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer() : null;
  return photo.map((value, k) => {
    const share = !isValue(value) ? 0 : soft ? smooth((soft[k] / 255) * 2 - 1) : 1;
    if (share === 1) return tone(value);
    const wider = widerAt(east - size / 2 + (((k % pixels) + 0.5) / pixels) * size, north + size / 2 - ((Math.floor(k / pixels) + 0.5) / pixels) * size);
    return share === 0 ? wider : tone(value) * share + wider * (1 - share);
  });
}

async function writePhoto(file, grey, pixels) {
  const data = Uint8Array.from(grey, value => Math.min(255, Math.max(0, Math.round(value))));
  const { size } = await sharp(data, { raw: { width: pixels, height: pixels, channels: 1 } }).webp({ quality: 80, effort: 6 }).toFile(file);
  return size;
}

// ─── One place ───────────────────────────────────────────────

const greyOf = colour => Float32Array.from({ length: colour.length / 3 }, (_, k) => 0.2126 * colour[k * 3] + 0.7152 * colour[k * 3 + 1] + 0.0722 * colour[k * 3 + 2]);

const COARSE_SIDE = 65;
const isBlack = value => value <= 0;

/** Where to put the middle square so that as much of it as possible has been measured and photographed. */
async function chooseShift(maps, at) {
  const [wide, far, near] = SQUARES;
  const step = wide.size / wide.cells;
  const most = Math.floor((far.size - near.size * 2) / 2 / step);
  const reach = far.size + 2 * most * step;
  const side = Math.round(reach / (far.size / (COARSE_SIDE - 1))) + 1;
  const layers = [];
  for (const { map, isBlank } of maps) layers.push(await sampleMap(map, { ...at({ size: reach }, side) }, isBlank));
  const known = layers[0].map((_, k) => (layers.every(layer => isValue(layer[k])) ? 1 : 0));
  const cell = reach / (side - 1);
  const shareAt = (east, north) => {
    let count = 0;
    for (let row = 0; row < COARSE_SIDE; row++) {
      for (let column = 0; column < COARSE_SIDE; column++) {
        const [x, y] = [(east + reach / 2 - far.size / 2) / cell + column, (reach / 2 - far.size / 2 - north) / cell + row];
        count += known[Math.round(y) * side + Math.round(x)];
      }
    }
    return count / COARSE_SIDE ** 2;
  };
  let best = { shift: [0, 0], score: -Infinity };
  for (let i = -most; i <= most; i++) {
    for (let j = -most; j <= most; j++) {
      const shift = [i * step, j * step];
      const score = shareAt(...shift) - (Math.hypot(...shift) / far.size) * 0.02; // rather in the middle
      if (score > best.score) best = { shift, score };
    }
  }
  return best.shift;
}

/** The first photo that shows (almost) all of the near square. */
async function choosePhoto(photos, at) {
  for (const photo of photos) {
    const near = await sampleMap(await photo.openSharp(), at(SQUARES[2], SQUARES[2].pixels, true), isBlack);
    if (near.filter(isValue).length > near.length * 0.97) return { photo, near };
  }
  throw new Error('No photo shows the landing place');
}

/** Of the days on which the pictures of a mosaic were taken, the one whose light fits. */
function findMoment(source, takenAt, bearing, match) {
  if (takenAt) return { date: takenAt, match: match(bearing(takenAt)) };
  const first = Math.min(...source.pictureSeconds);
  return source.pictureSeconds
    .filter(seconds => String(seconds).length === String(first).length || seconds > 1e9)
    .map(seconds => new Date(source.firstTakenAt.getTime() + (clockOf(seconds) - clockOf(first)) * 1000))
    .map(date => ({ date, sun: bearing(date) }))
    .filter(({ sun }) => sun.altitude > 0)
    .map(({ date, sun }) => ({ date, match: match(sun) }))
    .sort((a, b) => b.match - a.match)[0];
}

/**
 * Later pictures are numbered 900 million seconds ahead: M150633128 was taken on
 * 2011-01-25 at 22:17:41 and M1144922100 on 2014-01-21 at 05:40:33.
 */
const CLOCK_JUMP = 900_000_000;
const clockOf = seconds => (seconds >= 1e9 ? seconds - CLOCK_JUMP : seconds);

async function build(site) {
  const cacheDir = resolve(downloadDir, 'cache');
  const main = landed.get(site.craft[0]);
  const world = WORLDS[main.world];
  const placeOf = craft => (site.atLanding ? { lat: craft.landedLat, lon: craft.landedLon } : { lat: craft.lat, lon: craft.lon });
  const origin = placeOf(main);
  const at = ({ size }, side, isPixels = false, shift = [0, 0]) => ({ origin, radius: world.radius, size, side, isPixels, shift });
  const [wide, far, near] = SQUARES;

  const { lroc, hirise } = site.terrain;
  const source = await (hirise ? openHirise(hirise, cacheDir) : openLroc(lroc, cacheDir));
  const { photo, near: nearPhoto } = await choosePhoto(source.photos, at);
  const coarsePhoto = await photo.openCoarse();
  const shift = await chooseShift([{ map: source.heights }, { map: coarsePhoto, isBlank: isBlack }], at);
  const raw = [
    await sampleMap(await world.openHeights(cacheDir), at(wide, wide.cells + 1)),
    await sampleMap(source.heights, at(far, far.cells + 1, false, shift)),
    await sampleMap(source.heights, at(near, near.cells + 1)),
  ];
  const farJoined = joinToWider(raw[1], far.cells + 1, far.size, shift, reader(raw[0], wide.size, wide.cells + 1));
  const nearJoined = joinToWider(raw[2], near.cells + 1, near.size, [0, 0], reader(farJoined.heights, far.size, far.cells + 1, shift));
  const grids = [raw[0], farJoined.heights, nearJoined.heights];
  const base = grids[2][(near.cells / 2) * (near.cells + 1) + near.cells / 2];

  const farPhoto = await sampleMap(coarsePhoto, at(far, far.pixels, true, shift), isBlack);
  const widePhoto = greyOf(await sampleMap(photoMap(world.photo, cacheDir), at(wide, wide.pixels, true)));

  const side = far.cells + 1;
  const shaded = Float32Array.from({ length: side * side }, (_, k) => {
    const pixel = value => Math.min(far.pixels - 1, Math.round((value / (side - 1)) * far.pixels));
    return farPhoto[pixel(Math.floor(k / side)) * far.pixels + pixel(k % side)];
  });
  const bearing = date => bearingOf('sun', main.world, origin, date, world.radius / 1000);
  const moment = findMoment(source, await photo.takenAt(), bearing, sun => shadingMatch(raw[1], shaded, side, far.size, sun));

  // The wide map comes from another camera: give it the brightness of the photo it surrounds
  const tone = toneOf(farPhoto, world.darkest);
  const inner = widePhoto.filter((_, k) => Math.max(Math.abs((k % wide.pixels) - wide.pixels / 2), Math.abs(Math.floor(k / wide.pixels) - wide.pixels / 2)) < (far.size / wide.size) * wide.pixels);
  const gain = tone(meanOf(farPhoto)) / meanOf(inner);
  const wideGrey = widePhoto.map(value => value * gain);
  const wideAt = reader(wideGrey, wide.size, wide.pixels);
  const farGrey = await fillGaps(farPhoto, far, shift, tone, wideAt);
  const nearGrey = await fillGaps(nearPhoto, near, [0, 0], tone, reader(farGrey, far.size, far.pixels, shift));
  let bytes = 0;
  for (const [{ name, pixels }, grey] of [[wide, wideGrey], [far, farGrey], [near, nearGrey]]) bytes += await writePhoto(resolve(TEXTURES, `${site.id}-${name}.webp`), grey, pixels);

  const packed = SQUARES.map((square, k) => packHeights(aboveLevel(grids[k], square, k === 1 ? shift : [0, 0], base, world.radius), square.cells + 1, square.step));
  const heights = gzipSync(Buffer.concat(packed.map(({ buffer }) => Buffer.from(buffer))), { level: 9 });
  writeFileSync(resolve(DATA, `${site.id}.heights`), heights);
  const sun = bearing(moment.date);
  const round = (value, digits = 3) => Number(value.toFixed(digits));
  const inSky = ({ azimuth, altitude, distanceKm }, radiusKm) => ({ azimuth: round(azimuth), altitude: round(altitude), width: round((Math.asin(radiusKm / distanceKm) * 360) / Math.PI) });
  const earth = main.world === 'moon' && earthInSky(origin, moment.date);
  writeFileSync(resolve(DATA, `${site.id}.json`), `${JSON.stringify({
    id: site.id, name: site.name, world: main.world, ...origin,
    craft: site.craft.map(id => ({ id, at: offsetFrom(origin, world.radius, placeOf(landed.get(id))).map((metres, k) => round(metres + (site.seenAt?.[id]?.[k] ?? 0), 1)) })),
    ...(site.atLanding && { atLanding: true }),
    squares: SQUARES.map(({ name, size, cells, step }, k) => ({ photo: `${site.id}-${name}.webp`, size, cells, step, at: k === 1 ? shift : [0, 0] })),
    sun: inSky(sun, SUN_RADIUS_KM),
    ...(earth && { earth: { ...inSky(earth, EARTH_RADIUS_KM), north: earth.north.map(x => round(x, 5)), prime: earth.prime.map(x => round(x, 5)) } }),
    photo: { takenAt: moment.date.toISOString(), metresPerPixel: photo.sharpMetres, credit: source.credit, page: source.page },
    heightsCredit: `${source.credit}; ${world.heightsCredit}`,
  })}\n`);
  console.log(`${site.id}: ${photo.picture} ${photo.sharpMetres} m, ${moment.date.toISOString()}, Sun ${sun.altitude.toFixed(1)}° up at azimuth ${sun.azimuth.toFixed(1)}°, light fits ${moment.match.toFixed(2)}, `
    + `shift ${shift}, offset ${farJoined.offset.toFixed(1)}/${nearJoined.offset.toFixed(2)} m, missing ${(farJoined.missing * 100).toFixed(1)}/${(nearJoined.missing * 100).toFixed(1)}%, ${Math.round((bytes + heights.length) / 1024)} KB`);
}

const wanted = LANDING_SITES.filter(({ id }) => only.length === 0 || only.includes(id));
if (wanted.length === 0) throw new Error(`Unknown places: ${only.join(', ')}`);
let failures = 0;
for (const site of wanted) {
  await build(site).catch(error => {
    failures++;
    console.error(`${site.id}: ${error.message}`);
  });
}
const baked = LANDING_SITES.filter(({ id }) => existsSync(resolve(DATA, `${id}.json`)));
const entries = baked.map(({ id, name, craft }) => JSON.stringify({ id, name, world: landed.get(craft[0]).world, craft }));
writeFileSync(resolve(ROOT, 'lib/landing/places.json'), `[\n${entries.join(',\n')}\n]\n`);
process.exitCode = failures > 0 ? 1 : 0;
