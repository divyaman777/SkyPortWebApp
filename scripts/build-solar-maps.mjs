#!/usr/bin/env node
/**
 * Bakes the maps of the solar system's worlds from spacecraft and Hubble images.
 *
 * Output in public/textures/solar/:
 *   <id>.webp        global map, 180° W to 180° E, north up
 *   maps.json        { [id]: { width, height, missing } }  missing = share never photographed
 *   rings.bin        Saturn's rings, see bakeRings()
 *
 * Colours are not decoration: planets are scaled to their measured reflectivity
 * (scripts/solar/true-color.mjs), and worlds whose map was taken in black and
 * white stay grey unless NASA published a natural-colour picture.
 *
 * Usage: node scripts/build-solar-maps.mjs <download-dir> [id ...]
 *   Sources total about 900 MB; files already in <download-dir> are not fetched again.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import {
  fillGaps, findGaps, gapShare, meanColor, readFits, readMap, rollHalf, scaleChannels, squash, writeWebp,
} from './solar/map-image.mjs';
import { luminance, planetColor, toByte, toLinear } from './solar/true-color.mjs';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'textures', 'solar');
const [downloadDir, ...only] = process.argv.slice(2);
if (!downloadDir) throw new Error('Usage: node scripts/build-solar-maps.mjs <download-dir> [id ...]');

// ─── Sources (all public domain or free to use with credit) ──

const usgs = (map, layer, width) =>
  `https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/${map}_simp_cyl.map&SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap`
  + `&LAYERS=${layer}&STYLES=&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=${width}&HEIGHT=${width / 2}&FORMAT=image/png`;
const usgsMosaic = file => `https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/${file}`;
const opal = (cycle, planet, set, filter) =>
  `https://archive.stsci.edu/hlsps/opal/cycle${cycle}/${planet}/hlsp_opal_hst_wfc3-uvis_${planet}-${set}_${filter}_v1_globalmap.fits`;
const nasaResource = moon => {
  const name = `Uranus - ${moon[0].toUpperCase()}${moon.slice(1)}`;
  return `https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/${encodeURIComponent('Images and Textures')}/${encodeURIComponent(name)}/${encodeURIComponent(name)}.jpg`;
};
const nasaImage = id => `https://images-assets.nasa.gov/image/${id}/${id}~orig.jpg`;

async function source(name, url) {
  const file = resolve(downloadDir, name);
  if (existsSync(file)) return file;
  mkdirSync(downloadDir, { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer()));
  renameSync(`${file}.part`, file); // an interrupted download is never mistaken for a whole one
  return file;
}

// ─── Exposure ────────────────────────────────────────────────

/**
 * Real worlds range from coal to fresh snow. This keeps their order but
 * squeezes the range, as a photographer would by changing the exposure.
 */
const exposed = geometricAlbedo => 0.42 * geometricAlbedo ** 0.35;

function matchColor(map, gaps, color, geometricAlbedo) {
  const mean = meanColor(map, gaps);
  const target = exposed(geometricAlbedo) / luminance(color);
  return scaleChannels(map, mean.map((x, k) => (color[k] * target) / x));
}

const GREY = [1, 1, 1];
const COLOR_STEPS = 12;

/** Pixels of the sunlit part of a world in a natural-colour picture, from dark to bright. */
async function picturePixels(id, { x0 = 0, x1 = 1, y0 = 0, y1 = 1, darkest = 60 } = {}) {
  const file = await source(`${id}.jpg`, nasaImage(id));
  const { width, height } = await sharp(file).metadata();
  const area = { left: Math.round(x0 * width), top: Math.round(y0 * height), width: Math.round((x1 - x0) * width), height: Math.round((y1 - y0) * height) };
  const { data } = await sharp(file).extract(area).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const pixels = [];
  for (let k = 0; k < data.length; k += 3) {
    if (Math.max(data[k], data[k + 1], data[k + 2]) < darkest) continue; // space and the night side
    pixels.push([toLinear(data[k]), toLinear(data[k + 1]), toLinear(data[k + 2])]);
  }
  return pixels.sort((a, b) => luminance(a) - luminance(b));
}

const meanOf = pixels => pixels.reduce((sum, p) => sum.map((x, c) => x + p[c]), [0, 0, 0]).map(x => x / pixels.length);

/**
 * Gives a map the hues of a natural-colour picture: the darkest tenth of the
 * map gets the hue of the darkest tenth of the picture, and so on.
 */
function colorByBrightness(map, gaps, pixels) {
  const hues = Array.from({ length: COLOR_STEPS }, (_, k) => {
    const mean = meanOf(pixels.slice(Math.floor((k * pixels.length) / COLOR_STEPS), Math.floor(((k + 1) * pixels.length) / COLOR_STEPS)));
    return mean.map(x => x / luminance(mean));
  });
  const levels = [];
  for (let k = 0; k < gaps.length; k += 97) if (!gaps[k]) levels.push(luminance(map.rgb.subarray(k * 3, k * 3 + 3)));
  levels.sort((a, b) => a - b);
  const centers = hues.map((_, k) => levels[Math.floor(((k + 0.5) * levels.length) / COLOR_STEPS)]);
  for (let k = 0; k < gaps.length; k++) {
    const light = luminance(map.rgb.subarray(k * 3, k * 3 + 3));
    const next = Math.max(1, centers.findIndex(center => center >= light) === -1 ? COLOR_STEPS - 1 : centers.findIndex(center => center >= light));
    const t = Math.min(1, Math.max(0, (light - centers[next - 1]) / (centers[next] - centers[next - 1] || 1)));
    for (let c = 0; c < 3; c++) map.rgb[k * 3 + c] = light * (hues[next - 1][c] * (1 - t) + hues[next][c] * t);
  }
}

/**
 * Viking's colour channels were stretched, which turns the dark sands blue.
 * They are grey-brown: pull their hue towards the planet's measured one.
 */
function calmDarkHues(map, color) {
  const mean = luminance(meanColor(map));
  for (let k = 0; k < map.rgb.length; k += 3) {
    const pixel = map.rgb.subarray(k, k + 3);
    const light = luminance(pixel);
    const own = Math.min(1, Math.max(0.2, (light / mean - 0.75) / 0.6));
    for (let c = 0; c < 3; c++) pixel[c] = pixel[c] * own + ((light * color[c]) / luminance(color)) * (1 - own);
  }
}

// ─── Worlds with a surface ───────────────────────────────────

/**
 * albedo: geometric, from NASA's planetary fact sheets
 * (https://nssdc.gsfc.nasa.gov/planetary/factsheet/).
 */
const SURFACES = [
  { id: 'mercury', file: 'mercury.png', url: usgs('mercury/mercury', 'MESSENGER', 4096), width: 4096, albedo: 0.142, planet: 'mercury' },
  { id: 'mars', file: 'mars.png', url: usgs('mars/mars', 'MDIM21_color', 4096), width: 4096, albedo: 0.17, planet: 'mars', stretchedHues: true },
  { id: 'moon', file: 'moon.tif', url: 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_poles_4k.tif', width: 4096, albedo: 0.12, ownColor: true },
  { id: 'phobos', file: 'phobos.png', url: usgs('mars/phobos', 'VIKING', 1024), width: 1024, albedo: 0.071 },
  { id: 'deimos', file: 'deimos.png', url: usgs('mars/deimos', 'VIKING', 1024), width: 1024, albedo: 0.068 },
  { id: 'io', file: 'io.png', url: usgs('jupiter/io', 'SSI_VGR_color', 2048), width: 2048, albedo: 0.62, ownColor: true },
  { id: 'europa', file: 'europa.png', url: usgs('jupiter/europa', 'GALILEO_VOYAGER', 2048), width: 2048, albedo: 0.68, picture: ['PIA00502', { x1: 0.5 }] },
  { id: 'ganymede', file: 'ganymede.png', url: usgs('jupiter/ganymede', 'GALILEO_VOYAGER', 2048), width: 2048, albedo: 0.44, picture: ['PIA00716'] },
  { id: 'callisto', file: 'callisto.png', url: usgs('jupiter/callisto', 'GALILEO_VOYAGER', 2048), width: 2048, albedo: 0.19 },
  { id: 'mimas', file: 'mimas.png', url: usgs('saturn/mimas', 'CASSINI_MIMAS_MOSAIC', 2048), width: 2048, albedo: 0.6 },
  { id: 'enceladus', file: 'enceladus.png', url: usgs('saturn/enceladus', 'CASSINI_100m', 2048), width: 2048, albedo: 1 },
  { id: 'tethys', file: 'tethys.png', url: usgs('saturn/tethys', 'CASSINI', 2048), width: 2048, albedo: 0.8 },
  { id: 'dione', file: 'dione.png', url: usgs('saturn/dione', 'CASSINI_VOYAGER', 2048), width: 2048, albedo: 0.7 },
  { id: 'rhea', file: 'rhea.png', url: usgs('saturn/rhea', 'CASSINI_VOYAGER', 2048), width: 2048, albedo: 0.7 },
  { id: 'iapetus', file: 'iapetus.png', url: usgs('saturn/iapetus', 'CASSINI_VOYAGER', 2048), width: 2048, albedo: 0.2 },
  // Voyager 2 saw only the southern halves
  ...['miranda', 'ariel', 'umbriel', 'titania', 'oberon'].map(id => ({ id, file: `${id}.jpg`, url: nasaResource(id), width: 1024, albedo: { miranda: 0.32, ariel: 0.39, umbriel: 0.21, titania: 0.27, oberon: 0.23 }[id] })),
  { id: 'triton', file: 'triton_color.tif', url: usgsMosaic('Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif'), width: 2048, albedo: 0.76, picture: ['PIA02213'] },
  { id: 'pluto', file: 'pluto_color.jpg', url: nasaImage('PIA11707'), width: 4096, albedo: 0.52, picture: ['PIA19693', { x0: 0.69, x1: 0.75, y0: 0.2, y1: 0.33 }], startsAtZero: true },
  { id: 'charon', file: 'charon.png', url: usgs('pluto/charon', 'NEWHORIZONS_CHARON_MOSAIC', 2048), width: 2048, albedo: 0.41 },
  { id: 'ceres', file: 'ceres.tif', url: usgsMosaic('Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif'), width: 2048, albedo: 0.09, startsAtZero: true },
  { id: 'vesta', file: 'vesta_big.tif', url: usgsMosaic('Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif'), width: 2048, albedo: 0.42 },
  // Not what the eye sees: radar, and infrared through the haze
  { id: 'venus-radar', file: 'venus.png', url: usgs('venus/venus', 'MAGELLAN_color', 4096), width: 4096, albedo: 0.3, ownColor: true },
  { id: 'titan-surface', file: 'titan.png', url: usgs('saturn/titan', 'CASSINI', 2048), width: 2048, albedo: 0.22 },
];

async function bakeSurface({ id, file, url, width, albedo, planet, picture, ownColor, startsAtZero, stretchedHues }) {
  let map = await readMap(await source(file, url), width);
  if (startsAtZero) map = rollHalf(map);
  const gaps = findGaps(map);
  const missing = gapShare(gaps, map.width, map.height);
  if (picture) colorByBrightness(map, gaps, await picturePixels(...picture));
  matchColor(map, gaps, ownColor || picture ? meanColor(map, gaps) : planet ? planetColor(planet) : GREY, albedo);
  if (stretchedHues) calmDarkHues(map, planetColor(planet));
  if (missing > 0) fillGaps(map, gaps);
  return write(id, map, missing);
}

// ─── The giants, from Hubble's calibrated maps ───────────────

/**
 * Red, green and blue filters of the yearly OPAL maps, and the planet's shape.
 * Jupiter's hue comes from Cassini's true-colour portrait: the wide red band of
 * the albedo table includes methane absorption that the eye does not see.
 */
const GIANTS = [
  { id: 'jupiter', width: 3600, shape: 66854 / 71492, portrait: 'PIA04866', sets: [['jupiter', 32, 'jupiter', '2025a', ['f631n', 'f502n', 'f467m']]] },
  { id: 'saturn', width: 1800, shape: 54364 / 60268, sets: [
    ['saturn26', 33, 'saturn', '2026a', ['f631n', 'f502n', 'f467m']],
    // The rings hid part of the planet in 2026; two years earlier they hid another part
    ['saturn24', 31, 'saturn', '2024a', ['f631n', 'f502n', 'f467m']]] },
  { id: 'uranus', width: 720, shape: 24973 / 25559, bandsOnly: true, sets: [['uranus', 32, 'uranus', '2024a', ['f657n', 'f547m', 'f467m']]] },
  { id: 'neptune', width: 720, shape: 24341 / 24764, sets: [['neptune', 33, 'neptune', '2026a', ['f657n', 'f547m', 'f467m']]] },
];
/** Rows measured at the very edge of the disc are noise, degrees. */
const EDGE_NOISE_DEG = { jupiter: 4, saturn: 3, uranus: 12, neptune: 14 };
/** Latitudes seen steeply enough for their hue to be real; beyond, only the brightness is kept. */
const TRUSTED_HUE_DEG = { jupiter: [-60, 60], saturn: [-55, 40], uranus: [10, 90], neptune: [-75, 15] };
const HUE_FADE_DEG = 15;

function calmLimbHues(map, [south, north]) {
  const mean = meanColor(map);
  const hue = mean.map(x => x / luminance(mean));
  for (let y = 0; y < map.height; y++) {
    const latitude = 90 - ((y + 0.5) / map.height) * 180;
    const own = Math.max(0, 1 - Math.max(0, south - latitude, latitude - north) / HUE_FADE_DEG);
    if (own === 1) continue;
    for (let x = 0; x < map.width; x++) {
      const pixel = map.rgb.subarray((y * map.width + x) * 3, (y * map.width + x) * 3 + 3);
      const light = luminance(pixel);
      for (let c = 0; c < 3; c++) pixel[c] = pixel[c] * own + light * hue[c] * (1 - own);
    }
  }
}

async function readOpal([name, cycle, planet, set, filters], width) {
  const bands = [];
  for (const filter of filters) bands.push(readFits(await source(`${name}_${filter}.fits`, opal(cycle, planet, set, filter))));
  const height = width / 2;
  const rgb = new Float32Array(width * height * 3);
  bands.forEach((band, c) => {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const value = band.values[Math.round((y * (band.height - 1)) / (height - 1)) * band.width + Math.round((x * (band.width - 1)) / width)];
      rgb[(y * width + x) * 3 + c] = Number.isFinite(value) ? Math.max(0, value) : 0;
    }
  });
  return { width, height, rgb };
}

/** Marks rows without a full picture, and `margin` degrees next to them. */
function incompleteRows({ width, height, rgb }, margin) {
  const bad = new Uint8Array(height);
  const typical = [0, 1, 2].map(c => { const v = []; for (let k = c; k < rgb.length; k += 301 * 3) if (rgb[k] > 0) v.push(rgb[k]); return v.sort((a, b) => a - b)[v.length >> 1]; });
  for (let y = 0; y < height; y++) {
    let empty = 0;
    for (let x = 0; x < width; x++) if ([0, 1, 2].some(c => rgb[(y * width + x) * 3 + c] < typical[c] * 0.12)) empty++;
    if (empty > width * 0.004) bad[y] = 1;
  }
  const reach = Math.round((margin / 180) * height);
  return bad.map((_, y) => (bad.subarray(Math.max(0, y - reach), y + reach + 1).some(Boolean) ? 1 : 0));
}

const rowMean = ({ width, rgb }, y) => {
  const sum = [0, 0, 0];
  for (let k = 0; k < width * 3; k++) sum[k % 3] += rgb[y * width * 3 + k];
  return sum.map(x => x / width);
};

function setRow({ width, rgb }, y, color) {
  for (let k = 0; k < width * 3; k++) rgb[y * width * 3 + k] = color[k % 3];
}

/** Takes rows that `map` lacks from `other`, brought to the same brightness. */
function patchRows(map, bad, other, otherBad) {
  const both = [...bad.keys()].filter(y => !bad[y] && !otherBad[y]);
  const totals = both.reduce(([a, b], y) => [a.map((x, c) => x + rowMean(map, y)[c]), b.map((x, c) => x + rowMean(other, y)[c])], [[0, 0, 0], [0, 0, 0]]);
  scaleChannels(other, totals[0].map((x, c) => x / totals[1][c]));
  const stride = map.width * 3;
  for (let y = 0; y < map.height; y++) {
    if (!bad[y] || otherBad[y]) continue;
    map.rgb.set(other.rgb.subarray(y * stride, (y + 1) * stride), y * stride);
    bad[y] = 0;
  }
}

/** Rows no map has: the tone between the nearest measured rows. */
function bridgeRows(map, bad) {
  const good = [...bad.keys()].filter(y => !bad[y]);
  const means = new Map(good.map(y => [y, rowMean(map, y)]));
  for (let y = 0; y < map.height; y++) {
    if (!bad[y]) continue;
    const above = good.findLast(g => g < y);
    const below = good.find(g => g > y);
    if (above === undefined || below === undefined) { setRow(map, y, means.get(above ?? below)); continue; }
    const t = (y - above) / (below - above);
    setRow(map, y, means.get(above).map((x, c) => x * (1 - t) + means.get(below)[c] * t));
  }
}

async function bakeGiant({ id, width, shape, bandsOnly, portrait, sets }) {
  const maps = [];
  for (const set of sets) maps.push(await readOpal(set, width));
  const [map, ...others] = maps;
  const margin = EDGE_NOISE_DEG[id];
  const bad = incompleteRows(map, margin);
  for (const other of others) patchRows(map, bad, other, incompleteRows(other, margin));
  const missing = [...bad.keys()].filter(y => bad[y]).reduce((sum, y) => sum + Math.cos(((y + 0.5) / map.height - 0.5) * Math.PI), 0) / (map.height * (2 / Math.PI));
  bridgeRows(map, bad);
  if (bandsOnly) for (let y = 0; y < map.height; y++) setRow(map, y, rowMean(map, y));
  const hue = portrait ? meanOf(await picturePixels(portrait, { darkest: 110 })) : planetColor(id);
  matchColor(map, null, hue, luminance(planetColor(id)));
  calmLimbHues(map, TRUSTED_HUE_DEG[id]);
  return write(id, rollHalf(squash(map, shape)), missing);
}

// ─── Saturn's rings ──────────────────────────────────────────

const RING_FROM_KM = 72000;
const RING_TO_KM = 142000;
const RING_SAMPLES = 4096;
const OCCULTATION = 'UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB';

/** Reads how thick the rings are at each distance: Cassini watched a star shine through them. */
async function ringDepths() {
  const url = `https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/${OCCULTATION}`;
  const rows = readFileSync(await source(OCCULTATION, url), 'utf8').trim().split('\n').map(line => line.split(',').map(Number));
  return resample(rows.map(row => row[0]), rows.map(row => [Math.max(0, row[4])]));
}

function resample(radii, values) {
  let k = 0;
  return Array.from({ length: RING_SAMPLES }, (_, i) => {
    const radius = RING_FROM_KM + ((i + 0.5) / RING_SAMPLES) * (RING_TO_KM - RING_FROM_KM);
    if (radius < radii[0] || radius > radii.at(-1)) return values[0].map(() => 0);
    while (radii[k + 1] < radius) k++;
    const t = (radius - radii[k]) / (radii[k + 1] - radii[k]);
    return values[k].map((x, c) => x * (1 - t) + values[k + 1][c] * t);
  });
}

/** Mean linear colour of each column of a horizontal strip. */
async function strip(file, { left, top, width, height }) {
  const { data } = await sharp(file, { limitInputPixels: false }).extract({ left, top, width, height }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return Array.from({ length: width }, (_, x) => [0, 1, 2].map(c => {
    let sum = 0;
    for (let y = 0; y < height; y++) sum += toLinear(data[(y * width + x) * 3 + c]);
    return sum / height;
  }));
}

/**
 * Finds which pixel shows which distance from Saturn, by lining the picture's
 * gaps and edges up with those the star measured.
 */
function placeOnRings(columns, depths, guess) {
  const step = (RING_TO_KM - RING_FROM_KM) / RING_SAMPLES;
  const edges = depths.map(([depth], i) => Math.abs(Math.exp(-(depths[i + 2]?.[0] ?? 0)) - Math.exp(-(depths[i - 2]?.[0] ?? 0))) + 0 * depth);
  const light = columns.map(luminance);
  const contrast = light.map((_, x) => Math.abs((light[x + 2] ?? 0) - (light[x - 2] ?? 0)));
  const score = (origin, scale) => {
    let [sum, a2, b2] = [0, 0, 0];
    for (let x = 0; x < contrast.length; x += 1) {
      const i = Math.round((origin + x * scale - RING_FROM_KM) / step);
      const edge = edges[i] ?? 0;
      sum += Math.sqrt(contrast[x] * edge); a2 += contrast[x]; b2 += edge;
    }
    return sum / Math.sqrt(a2 * b2);
  };
  let best = { score: 0, ...guess };
  for (const [reach, fine] of [[2400, 40], [80, 8], [16, 2]]) {
    const { origin, scale } = best;
    const width = contrast.length * scale;
    for (let near = -reach; near <= reach; near += fine) for (let far = -reach; far <= reach; far += fine) {
      const candidate = { origin: origin + near, scale: (width + far - near) / contrast.length };
      const value = score(candidate.origin, candidate.scale);
      if (value > best.score) best = { score: value, ...candidate };
    }
  }
  return best;
}

/**
 * rings.bin: RING_SAMPLES × 3 pixels of RGBA, from RING_FROM_KM to RING_TO_KM:
 *   row 0  colour of the sunlit side   (PIA06193, natural colour)
 *   row 1  colour of the unlit side    (PIA08389, natural colour)
 *   row 2  normal optical depth in red, 255 = 5
 */
async function bakeRings() {
  const depths = await ringDepths();
  const lit = await strip(await source('PIA06193.jpg', nasaImage('PIA06193')), await ansa(await source('PIA06193.jpg', nasaImage('PIA06193'))));
  const unlit = await strip(await source('rings.jpg', 'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia08/pia08389/PIA08389.jpg'), { left: 0, top: 400, width: 11298, height: 180 });
  const rows = [
    [lit, placeOnRings(lit, depths, { origin: 74000, scale: 38 })],
    [unlit, placeOnRings(unlit, depths, { origin: 72500, scale: 6.05 })],
  ].map(([columns, { origin, scale, score }]) => {
    console.log(`  ring picture: ${origin.toFixed(0)} km + ${scale.toFixed(3)} km per pixel, match ${score.toFixed(3)}`);
    return resample(columns.map((_, x) => origin + x * scale), columns);
  });
  const brightest = Math.max(...smooth(rows[0].map(luminance), 40));
  const target = exposed(0.5) * 1.15; // the bright B ring slightly outshines the planet
  const out = Buffer.alloc(RING_SAMPLES * 3 * 4, 255);
  for (let i = 0; i < RING_SAMPLES; i++) {
    rows.forEach((row, y) => row[i].forEach((x, c) => { out[(y * RING_SAMPLES + i) * 4 + c] = toByte((x / brightest) * target); }));
    out[(2 * RING_SAMPLES + i) * 4] = Math.round(Math.min(1, depths[i][0] / 5) * 255);
  }
  writeFileSync(resolve(OUT_DIR, 'rings.bin'), out);
}

const smooth = (values, reach) => values.map((_, k) => { const part = values.slice(Math.max(0, k - reach), k + reach); return part.reduce((a, b) => a + b, 0) / part.length; });

/** The strip along the rings' long axis, right of the planet, where a pixel is a fixed distance. */
async function ansa(file) {
  const { width, height } = await sharp(file, { limitInputPixels: false }).metadata();
  const { data } = await sharp(file, { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bright = (x, y) => data[(y * width + x) * 3 + 1] > 70;
  let tip = { x: 0, y: 0 };
  const rowsAtTip = [];
  for (let y = Math.round(height * 0.3); y < height * 0.7; y++) {
    let x = width - 1;
    while (x > width / 2 && !(bright(x, y) && bright(x - 4, y) && bright(x - 8, y))) x--;
    if (x > tip.x) { tip = { x, y }; rowsAtTip.length = 0; }
    if (x === tip.x) rowsAtTip.push(y);
  }
  const middle = rowsAtTip[rowsAtTip.length >> 1];
  console.log(`  outer edge of the A ring at pixel ${tip.x}, ${middle}`);
  const from = Math.round(width * 0.71);
  return { left: from, top: middle - 8, width: Math.min(width, tip.x + 160) - from, height: 17 };
}

// ─── Output ──────────────────────────────────────────────────

mkdirSync(OUT_DIR, { recursive: true });
const manifestFile = resolve(OUT_DIR, 'maps.json');
const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};

async function write(id, map, missing) {
  const isSoft = GIANTS.some(giant => giant.id === id); // faint detail that stronger compression would wipe out
  const { size } = await writeWebp(map, resolve(OUT_DIR, `${id}.webp`), isSoft ? 94 : 84);
  manifest[id] = { width: map.width, height: map.height, missing: Number(missing.toFixed(3)) };
  console.log(`${id.padEnd(14)} ${map.width} px, ${(size / 1024).toFixed(0)} KB, ${(missing * 100).toFixed(1)}% never photographed`);
}

const wanted = id => only.length === 0 || only.includes(id);
for (const surface of SURFACES.filter(({ id }) => wanted(id))) await bakeSurface(surface);
for (const giant of GIANTS.filter(({ id }) => wanted(id))) await bakeGiant(giant);
if (wanted('rings')) await bakeRings();
writeFileSync(manifestFile, JSON.stringify(manifest));
