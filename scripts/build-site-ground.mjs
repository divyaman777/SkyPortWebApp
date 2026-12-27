#!/usr/bin/env node
/**
 * Bakes the ground of every space site: a photo from above draped over real
 * terrain, with a sharper square around the hardware where one is available.
 *
 * Output:
 *   public/textures/sites/<place>-far.webp, <place>-near-<n>.webp
 *   public/data/sites/<place>.heights   gzip of Int16 decimetres above `base`, each the
 *                                       difference to the one before: far grid, then near grids
 *   scripts/sites/ground/<place>.json   what build-sites.mjs needs to describe them
 *
 * Usage: node scripts/build-site-ground.mjs <download-dir> [place ids ...]
 */

import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import sharp from 'sharp';
import { paintOutDishes } from './sites/clean-ground.mjs';
import { aerialSource, blankShare, sentinel } from './sites/imagery.mjs';
import { modelsOf } from './sites/models.mjs';
import { atOffset, groupIntoPlaces, hardwarePositions, loadSites, offsetFrom } from './sites/places.mjs';
import { loadJapaneseTerrain, loadTerrain } from './sites/terrain.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
const TEXTURES = resolve(ROOT, 'public/textures/sites');
const DATA = resolve(ROOT, 'public/data/sites');
const NOTES = resolve(ROOT, 'scripts/sites/ground');
const [downloadDir, ...only] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: node scripts/build-site-ground.mjs <download-dir> [place ids ...]');
[TEXTURES, DATA, NOTES].forEach(dir => mkdirSync(dir, { recursive: true }));

export const GRID = 128; // cells along each side of a square
const FAR_SIZE_M = 12_000;
const FAR_MARGIN_M = 9_000;
const FAR_LIMIT_M = 34_000;
const NEAR_HALF_M = 700;
const NEAR_MARGIN_M = 260;
const FAR_PIXELS = 1280;
const NEAR_PIXELS = 2048;
const FAR_ZOOM = 12;
const NEAR_ZOOM = 14;
const PLACES_AT_ONCE = 3;
const LANDMARK_RADII = { 'green-bank': 52, lovell: 39 };
/** Where a photo taken at a slant, or a shadow apart from its dish, shows it: metres [east, north] from where it stands. */
const SEEN_BESIDE = {
  'iram-30m': { at: [7, -12], radius: 16 },
  'nobeyama-45m': { at: [4, 26], radius: 23 },
  'green-bank-telescope': { at: [-27, 78], radius: 42 },
};

// ─── Layout ──────────────────────────────────────────────────

const bounds = points => {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys) };
};

/** One square covers everything, unless hardware is spread over tens of kilometres. */
function farSquare(points) {
  const box = bounds(points);
  const spread = Math.max(box.east - box.west, box.north - box.south);
  return {
    east: (box.west + box.east) / 2, north: (box.south + box.north) / 2,
    size: Math.min(FAR_LIMIT_M, Math.max(FAR_SIZE_M, spread + FAR_MARGIN_M)),
  };
}

const overlaps = (a, b) => Math.abs(a.east - b.east) < a.half + b.half && Math.abs(a.north - b.north) < a.half + b.half;

/** Squares around each cluster of hardware, merged until none overlap. */
function nearSquares(points) {
  let squares = points.map(point => ({ points: [point], east: point[0], north: point[1], half: NEAR_HALF_M }));
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < squares.length && !changed; i++) {
      const j = squares.findIndex((other, k) => k > i && overlaps(squares[i], other));
      if (j < 0) continue;
      const joined = [...squares[i].points, ...squares[j].points];
      const box = bounds(joined);
      const half = Math.max(NEAR_HALF_M, Math.max(box.east - box.west, box.north - box.south) / 2 + NEAR_MARGIN_M);
      const merged = { points: joined, east: (box.west + box.east) / 2, north: (box.south + box.north) / 2, half };
      squares = [...squares.filter((_, k) => k !== i && k !== j), merged];
      changed = true;
    }
  }
  return squares.map(({ east, north, half }) => ({ east, north, size: 2 * half }));
}

/** Aligns a near square with the far grid, so that the two meshes share their edge. */
function snap({ east, north, size }, far) {
  const cell = far.size / GRID;
  const cells = Math.ceil(size / cell);
  const line = (value, centre) => Math.round((value - size / 2 - (centre - far.size / 2)) / cell);
  const [column, row] = [line(east, far.east), line(north, far.north)];
  return {
    east: far.east - far.size / 2 + (column + cells / 2) * cell,
    north: far.north - far.size / 2 + (row + cells / 2) * cell,
    size: cells * cell, column, row, cells,
  };
}

const boxOf = (origin, { east, north, size }) => {
  const [low, high] = [atOffset(origin, [east - size / 2, north - size / 2]), atOffset(origin, [east + size / 2, north + size / 2])];
  return { west: low.lon, south: low.lat, east: high.lon, north: high.lat };
};

// ─── Heights ─────────────────────────────────────────────────

const SIDE = GRID + 1;

/** Rows from north to south, columns from west to east. */
async function sampleGrid(origin, square, zoom) {
  const [box, cacheDir] = [boxOf(origin, square), resolve(downloadDir, 'terrain')];
  const isJapaneseDetail = origin.country === 'Japan' && zoom === NEAR_ZOOM;
  const heightAt = isJapaneseDetail ? await loadJapaneseTerrain(box, cacheDir) : await loadTerrain(box, zoom, cacheDir);
  const step = square.size / GRID;
  return Float64Array.from({ length: SIDE * SIDE }, (_, k) => {
    const offset = [square.east - square.size / 2 + (k % SIDE) * step, square.north + square.size / 2 - Math.floor(k / SIDE) * step];
    return Math.max(0, heightAt(atOffset(origin, offset))); // the sea floor is not the ground
  });
}

/**
 * The worldwide heights come from radar, which also saw the tallest structures:
 * launch towers and big dishes stand in it as steep hills on flat land. Found by
 * comparing every place's hardware with the ground 200 m around it:
 * [metres east, metres north, radius].
 */
const STRUCTURES_IN_RADAR = {
  'jiuquan-91': [[50, -30, 150]],
  'kourou-ela-4': [[1766, -3589, 130]],
  'sriharikota-flp': [[20, -90, 130], [-160, 10, 110]],
  'parkes-murriyang': [[0, -20, 130]],
  'dsn-canberra': [[-20, -30, 100]],
  'baikonur-45-1': [[20, -110, 90]],
  'baikonur-81-24': [[3731, -3480, 130]],
};
const RIM_POINTS = 24;

/** Puts back the ground under a structure, as the land around it suggests. */
function removeStructure(grid, square, [east, north, radius]) {
  const step = square.size / GRID;
  const [x, y] = [(east - square.east + square.size / 2) / step, (square.north + square.size / 2 - north) / step];
  const cells = radius / step;
  if (x < cells || y < cells || x > GRID - cells || y > GRID - cells) return grid;
  const rim = Array.from({ length: RIM_POINTS }, (_, k) => {
    const angle = (k / RIM_POINTS) * 2 * Math.PI;
    const [px, py] = [x + Math.cos(angle) * cells, y + Math.sin(angle) * cells];
    return { px, py, height: bilinear(grid, px, py) };
  });
  return grid.map((height, k) => {
    const [column, row] = [k % SIDE, Math.floor(k / SIDE)];
    if (Math.hypot(column - x, row - y) >= cells) return height;
    const weights = rim.map(({ px, py }) => 1 / Math.max(1e-6, (column - px) ** 2 + (row - py) ** 2));
    return rim.reduce((sum, { height: rimHeight }, i) => sum + rimHeight * weights[i], 0) / weights.reduce((sum, weight) => sum + weight, 0);
  });
}

const KERNEL = [0.06, 0.24, 0.4, 0.24, 0.06];
/** Radar heights jump by a metre or two from cell to cell where the ground is flat. */
function smooth(grid) {
  const pass = (from, stride) => from.map((_, k) => {
    const [row, column] = [Math.floor(k / SIDE), k % SIDE];
    return KERNEL.reduce((sum, weight, i) => {
      const shift = i - 2;
      const at = stride === 1 ? row * SIDE + Math.min(GRID, Math.max(0, column + shift)) : Math.min(GRID, Math.max(0, row + shift)) * SIDE + column;
      return sum + weight * from[at];
    }, 0);
  });
  return pass(pass(grid, 1), SIDE);
}

function bilinear(grid, x, y) {
  const [x0, y0] = [Math.min(GRID - 1, Math.floor(x)), Math.min(GRID - 1, Math.floor(y))];
  const [u, v] = [x - x0, y - y0];
  const at = (row, column) => grid[row * SIDE + column];
  return (at(y0, x0) * (1 - u) + at(y0, x0 + 1) * u) * (1 - v) + (at(y0 + 1, x0) * (1 - u) + at(y0 + 1, x0 + 1) * u) * v;
}

const EDGE_CELLS = 14;
/** Near its edge a near grid turns into the far one, whose coarser line it must meet. */
function meetFar(near, square, far) {
  return near.map((height, k) => {
    const [row, column] = [Math.floor(k / SIDE), k % SIDE];
    const toEdge = Math.min(row, column, GRID - row, GRID - column) / EDGE_CELLS;
    if (toEdge >= 1) return height;
    const x = square.column + (column / GRID) * square.cells;
    const y = GRID - (square.row + square.cells) + (row / GRID) * square.cells;
    const share = toEdge * toEdge * (3 - 2 * toEdge);
    return bilinear(far, x, y) * (1 - share) + height * share;
  });
}

const LEVEL_RADIUS_M = 32;
/** Everything built stands on levelled ground; the terrain data is too coarse to show it. */
function level(grid, square, [east, north], radius = LEVEL_RADIUS_M) {
  const step = square.size / GRID;
  const distance = k => Math.hypot(
    square.east - square.size / 2 + (k % SIDE) * step - east,
    square.north + square.size / 2 - Math.floor(k / SIDE) * step - north,
  );
  const around = [...grid].filter((_, k) => distance(k) < radius * 1.5).sort((a, b) => a - b);
  if (around.length === 0) return grid;
  const platform = around[Math.floor(around.length * 0.4)];
  return grid.map((height, k) => {
    const t = Math.min(1, Math.max(0, (distance(k) - radius) / radius));
    const share = t * t * (3 - 2 * t);
    return platform * (1 - share) + height * share;
  });
}

/** Two telescopes hang in natural hollows, which must stay clear of the bowl: its radius and the sphere it is cut from. */
const BOWLS = { fast: { radius: 250, sphere: 300 }, arecibo: { radius: 152.5, sphere: 265 } };
const BOWL_CLEARANCE_M = 5;

function carveBowl(grid, square, { radius, sphere }) {
  const step = square.size / GRID;
  const distance = k => Math.hypot(square.east - square.size / 2 + (k % SIDE) * step, square.north + square.size / 2 - Math.floor(k / SIDE) * step);
  const bottom = Math.min(...grid.filter((_, k) => distance(k) < radius));
  return grid.map((height, k) => {
    const r = distance(k);
    if (r > radius + step) return height;
    return Math.min(height, bottom + sphere - Math.sqrt(sphere ** 2 - Math.min(r, radius) ** 2) - (r > radius / 4 ? BOWL_CLEARANCE_M : 0));
  });
}

function encodeHeights(grids, base) {
  const flat = grids.flatMap(grid => [...grid].map(height => Math.round((height - base) * 10)));
  return gzipSync(Buffer.from(Int16Array.from(flat, (value, k) => value - (flat[k - 1] ?? 0)).buffer), { level: 9 });
}

// ─── One place ───────────────────────────────────────────────

/** Days on which thin cloud slipped past the satellite's own cloud map; found by looking at the photos. */
const HAZY_DAYS = { 'esa-kiruna': ['2026-08-13'] };
/** Clear winter days there come with steep slopes that the satellite's processing made far too bright: this one has a high Sun. */
const CHOSEN_DAYS = { 'xichang-lc-2': '2026-03-26' };
const isGoodDay = ({ id }) => day => (CHOSEN_DAYS[id] ? day === CHOSEN_DAYS[id] : !HAZY_DAYS[id]?.includes(day));

const [BARELY_BLANK, MOSTLY_BLANK] = [0.002, 0.7];
const isBlank = (data, k) => data[k] + data[k + 1] + data[k + 2] === 0;

/** Raw RGB of a square on the ground: an aerial photo with Sentinel-2 where it has gaps, such as the sea. */
async function photograph(place, square, pixels, aerial) {
  const box = boxOf(place, square);
  const cacheDir = resolve(downloadDir, place.id);
  let photo = null;
  if (aerial) {
    const { image, ...about } = await aerial(box, pixels, cacheDir);
    const data = await image.removeAlpha().toColourspace('srgb').resize(pixels, pixels).raw().toBuffer();
    photo = { ...about, data, pixels, isAerial: true };
    const blank = blankShare(data);
    if (blank < BARELY_BLANK) return photo;
    if (blank > MOSTLY_BLANK) photo = null;
  }
  const { image, ...about } = await sentinel(box, pixels, cacheDir, isGoodDay(place));
  const satellite = { ...about, data: await image.raw().toBuffer(), pixels, isAerial: false };
  if (!photo) return satellite;
  const { data } = photo;
  const hasPhoto = k => !isBlank(data, k);
  const filler = recolored(satellite.data, channelMeans(satellite.data, hasPhoto), channelMeans(data, hasPhoto));
  for (let k = 0; k < data.length; k += 3) if (isBlank(data, k)) filler.copy(data, k, k, k + 3);
  return { ...photo, credit: `${photo.credit}; ${satellite.credit}` };
}

async function savePhoto({ data, pixels, credit, date }, file) {
  await sharp(data, { raw: { width: pixels, height: pixels, channels: 3 } }).webp({ quality: 72, effort: 6 }).toFile(resolve(TEXTURES, file));
  return { file, credit, ...(date && { date }) };
}

/** Mean of each colour channel over the pixels that `isWanted`, given by their index in the RGB data. */
function channelMeans(data, isWanted) {
  const sum = [0, 0, 0];
  let count = 0;
  for (let k = 0; k < data.length; k += 3) {
    if (!isWanted(k)) continue;
    count++;
    for (let c = 0; c < 3; c++) sum[c] += data[k + c];
  }
  return sum.map(total => total / count);
}

const GAIN_LIMITS = [0.5, 1.9];
const gainOf = (wanted, actual) => Math.min(GAIN_LIMITS[1], Math.max(GAIN_LIMITS[0], wanted / Math.max(1, actual)));

/** Two cameras see the same ground in different tints: gives one photo the other's. */
function recolored(data, from, to) {
  const gains = from.map((mean, c) => gainOf(to[c], mean));
  return Buffer.from(data.map((value, k) => Math.min(255, Math.round(value * gains[k % 3]))));
}

const EDGE_SHARE = 0.22;
const BLUR_PIXELS = 2.5;
/** The photos may be from different seasons; a stronger tint than this would colour white buildings. */
const MAX_TINT = 0.02;

/**
 * Gives an aerial photo the colours that the satellite measured there. In the
 * middle that is one tint for the whole photo; towards the edge it follows the
 * satellite's photo from place to place, so that no seam shows.
 */
async function matchToFar(near, square, far, farPlace) {
  const perMetre = far.pixels / farPlace.size;
  const side = Math.round(square.size * perMetre);
  const left = Math.round((square.east - square.size / 2 - (farPlace.east - farPlace.size / 2)) * perMetre);
  const top = Math.round((farPlace.north + farPlace.size / 2 - (square.north + square.size / 2)) * perMetre);
  const raw = pixels => ({ raw: { width: pixels, height: pixels, channels: 3 } });
  const wanted = await sharp(await sharp(far.data, raw(far.pixels)).extract({ left, top, width: side, height: side }).raw().toBuffer(), raw(side)).blur(BLUR_PIXELS).raw().toBuffer();
  const actual = await sharp(await sharp(near.data, raw(near.pixels)).resize(side, side).raw().toBuffer(), raw(side)).blur(BLUR_PIXELS).raw().toBuffer();
  const [wantedMeans, actualMeans] = [wanted, actual].map(data => channelMeans(data, () => true));
  const exact = wantedMeans.map((mean, c) => gainOf(mean, actualMeans[c]));
  const brightness = (exact[0] + exact[1] + exact[2]) / 3;
  const overall = exact.map(gain => brightness * Math.min(1 + MAX_TINT, Math.max(1 - MAX_TINT, gain / brightness)));
  const gains = Float32Array.from(wanted, (value, k) => {
    const [x, y] = [Math.floor(k / 3) % side, Math.floor(k / 3 / side)];
    const inward = Math.min(1, Math.min(x, y, side - 1 - x, side - 1 - y) / (side * EDGE_SHARE));
    const share = inward * inward * (3 - 2 * inward);
    return gainOf(value, actual[k]) * (1 - share) + overall[k % 3] * share;
  });
  const data = Buffer.alloc(near.data.length);
  const scale = side / near.pixels;
  for (let row = 0; row < near.pixels; row++) {
    const y = Math.min(side - 1.001, Math.max(0, (row + 0.5) * scale - 0.5));
    const [y0, v] = [Math.floor(y), y - Math.floor(y)];
    for (let column = 0; column < near.pixels; column++) {
      const x = Math.min(side - 1.001, Math.max(0, (column + 0.5) * scale - 0.5));
      const [x0, u] = [Math.floor(x), x - Math.floor(x)];
      for (let c = 0; c < 3; c++) {
        const at = (r, q) => gains[(r * side + q) * 3 + c];
        const gain = (at(y0, x0) * (1 - u) + at(y0, x0 + 1) * u) * (1 - v) + (at(y0 + 1, x0) * (1 - u) + at(y0 + 1, x0 + 1) * u) * v;
        const k = (row * near.pixels + column) * 3 + c;
        data[k] = Math.min(255, Math.round(near.data[k] * gain));
      }
    }
  }
  return { ...near, data };
}

/** The dishes that stand on this ground as models, which its photos show too. */
function dishesAt(place) {
  const dishes = place.sites.flatMap(site => modelsOf(site, place)).flatMap(({ spec, positions }) => {
    const radius = spec.type === 'dish' ? spec.diameter / 2 : LANDMARK_RADII[spec.name];
    return radius ? positions.map(at => ({ at, radius })) : [];
  });
  const beside = SEEN_BESIDE[place.id];
  if (!beside) return dishes;
  const [east, north] = dishes[0].at;
  return [...dishes, { at: [east + beside.at[0], north + beside.at[1]], radius: beside.radius }];
}

async function bake(place) {
  const points = place.sites.flatMap(site => hardwarePositions(site).map(position => offsetFrom(place, position)));
  const far = farSquare(points);
  const near = nearSquares(points).map(square => snap(square, far));
  const withoutStructures = (grid, square) => (STRUCTURES_IN_RADAR[place.id] ?? []).reduce((cleared, structure) => removeStructure(cleared, square, structure), grid);
  const farGrid = withoutStructures(await sampleGrid(place, far, FAR_ZOOM), far);
  const nearGrids = await Promise.all(near.map(async square => {
    const inside = points.filter(([x, y]) => Math.abs(x - square.east) < square.size / 2 && Math.abs(y - square.north) < square.size / 2);
    const levelled = inside.reduce((grid, point) => level(grid, square, point), smooth(withoutStructures(await sampleGrid(place, square, NEAR_ZOOM), square)));
    return meetFar(BOWLS[place.id] ? carveBowl(levelled, square, BOWLS[place.id]) : levelled, square, farGrid);
  }));
  const base = Math.round(farGrid[Math.floor(SIDE / 2) * SIDE + Math.floor(SIDE / 2)]);
  writeFileSync(resolve(DATA, `${place.id}.heights`), encodeHeights([farGrid, ...nearGrids], base));

  const aerial = aerialSource(place);
  const dishes = dishesAt(place);
  const farPhoto = await photograph(place, far, FAR_PIXELS, null); // the wide aerial mosaics are patchworks of many days
  const nearPhotos = aerial ? await Promise.all(near.map(async square => {
    const photo = await photograph(place, square, NEAR_PIXELS, aerial);
    return photo.isAerial ? matchToFar(paintOutDishes(photo, square, dishes), square, farPhoto, far) : photo;
  })) : [];
  const note = {
    base,
    far: { ...far, photo: await savePhoto(farPhoto, `${place.id}-far.webp`) },
    near: await Promise.all(near.map(async (square, k) => ({
      ...square, photo: nearPhotos[k]?.isAerial ? await savePhoto(nearPhotos[k], `${place.id}-near-${k}.webp`) : null,
    }))),
  };
  writeFileSync(resolve(NOTES, `${place.id}.json`), JSON.stringify(note, null, 1));
  console.log(`${place.id}: ${place.sites.length} site(s), ${near.length} near, base ${base} m, ${nearPhotos.length > 0 ? 'aerial' : ''} ${farPhoto.date}, ${(farPhoto.hidden * 100).toFixed(1)}% hidden`);
}

const places = groupIntoPlaces(loadSites()).filter(({ id }) => only.length === 0 || only.includes(id));
const failures = [];
const queue = [...places];
await Promise.all(Array.from({ length: PLACES_AT_ONCE }, async () => {
  for (let place = queue.shift(); place; place = queue.shift()) {
    try {
      await bake(place);
    } catch (error) {
      failures.push(place.id);
      console.error(`${place.id}: ${error.message}`);
    }
  }
}));
if (failures.length > 0) {
  console.error(`Failed: ${failures.join(' ')}`);
  process.exitCode = 1;
}
