/** Reads a window of a huge map file on a server without downloading the rest of it. */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { inflateSync } from 'zlib';

const HEADERS = { 'User-Agent': 'Mozilla/5.0' };
const ATTEMPTS = 6;
const PAUSE_MS = 700; // the archives turn away hurried visitors
const TOO_MANY_REQUESTS = 429;
const REST_MS = 45_000;
const REQUEST_BYTES = 24_000_000;
const HEAD_BYTES = 65_536;
const rad = degrees => (degrees * Math.PI) / 180;

export async function fetchBytes(url, from, length, cacheDir) {
  mkdirSync(cacheDir, { recursive: true });
  const file = resolve(cacheDir, `${createHash('sha1').update(`${url} ${from} ${length}`).digest('hex')}.bin`);
  if (existsSync(file)) return readFileSync(file);
  const parts = [];
  for (let at = from; at < from + length; at += REQUEST_BYTES) {
    parts.push(await requestRange(url, at, Math.min(at + REQUEST_BYTES, from + length) - 1));
  }
  const bytes = Buffer.concat(parts);
  writeFileSync(file, bytes);
  return bytes;
}

const rest = milliseconds => new Promise(done => setTimeout(done, milliseconds));

async function requestRange(url, first, last) {
  for (let attempt = 1; ; attempt++) {
    try {
      await rest(PAUSE_MS);
      const response = await fetch(url, { headers: { ...HEADERS, Range: `bytes=${first}-${last}` } });
      if (response.status === TOO_MANY_REQUESTS) await rest(REST_MS);
      if (response.status !== 206) throw new Error(`${url} answered with ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === ATTEMPTS) throw new Error(`Bytes ${first} to ${last} of ${url}: ${error.message}`);
      await rest(attempt * 2000);
    }
  }
}

// ─── TIFF ────────────────────────────────────────────────────

const TYPE_BYTES = { 1: 1, 2: 1, 3: 2, 4: 4, 11: 4, 12: 8, 16: 8 };
const TAG = {
  width: 256, height: 257, bits: 258, compression: 259, stripOffsets: 273, bands: 277, rowsPerStrip: 278, stripBytes: 279, predictor: 317,
  tileWidth: 322, tileHeight: 323, tileOffsets: 324, tileBytes: 325, sampleFormat: 339, pixelScale: 33550, tiePoint: 33922, geoKeys: 34735, geoNumbers: 34736,
};
const [NO_COMPRESSION, LZW, DEFLATE, OLD_DEFLATE] = [1, 5, 8, 32946];

const readNumber = (bytes, at, type) => {
  switch (type) {
    case 1: return bytes[at];
    case 3: return bytes.readUInt16LE(at);
    case 4: return bytes.readUInt32LE(at);
    case 11: return bytes.readFloatLE(at);
    case 12: return bytes.readDoubleLE(at);
    case 16: return Number(bytes.readBigUInt64LE(at));
    default: throw new Error(`TIFF field type ${type} is not supported`);
  }
};

/** Opens a little-endian TIFF or BigTIFF. */
export async function openTiff(url, cacheDir) {
  const read = (from, length) => fetchBytes(url, from, length, cacheDir);
  const head = await read(0, HEAD_BYTES);
  if (head.toString('latin1', 0, 2) !== 'II') throw new Error(`${url} is not a little-endian TIFF`);
  const isBig = head.readUInt16LE(2) === 43;
  const start = isBig ? Number(head.readBigUInt64LE(8)) : head.readUInt32LE(4);
  const directory = start + HEAD_BYTES / 4 < HEAD_BYTES ? head.subarray(start) : await read(start, 4096);
  const count = isBig ? Number(directory.readBigUInt64LE(0)) : directory.readUInt16LE(0);
  const [first, step, inline] = isBig ? [8, 20, 8] : [2, 12, 4];
  const fields = new Map();
  for (let k = 0; k < count; k++) {
    const at = first + k * step;
    const [tag, type] = [directory.readUInt16LE(at), directory.readUInt16LE(at + 2)];
    const length = isBig ? Number(directory.readBigUInt64LE(at + 4)) : directory.readUInt32LE(at + 4);
    fields.set(tag, { type, length, at: at + step - inline });
  }
  /** Values `from` to `to` of a field. */
  const field = async (tag, from = 0, to = Infinity) => {
    const entry = fields.get(tag);
    if (!entry) return null;
    const { type, length, at } = entry;
    const [size, last] = [TYPE_BYTES[type] ?? 1, Math.min(length, to)];
    if (size * length <= inline) return Array.from({ length: last - from }, (_, k) => readNumber(directory, at + (from + k) * size, type));
    const pointer = isBig ? Number(directory.readBigUInt64LE(at)) : directory.readUInt32LE(at);
    const bytes = await read(pointer + from * size, (last - from) * size);
    return Array.from({ length: last - from }, (_, k) => readNumber(bytes, k * size, type));
  };
  const one = async (tag, fallback) => (await field(tag, 0, 1))?.[0] ?? fallback;

  const [width, height, bits, compression, bands] = [await one(TAG.width), await one(TAG.height), await one(TAG.bits, 8), await one(TAG.compression, 1), await one(TAG.bands, 1)];
  const format = await one(TAG.sampleFormat, 1);
  const isTiled = fields.has(TAG.tileOffsets);
  const block = isTiled
    ? { width: await one(TAG.tileWidth), height: await one(TAG.tileHeight), offsets: TAG.tileOffsets, sizes: TAG.tileBytes }
    : { width, height: await one(TAG.rowsPerStrip, height), offsets: TAG.stripOffsets, sizes: TAG.stripBytes };
  const predictor = await one(TAG.predictor, 1);
  const bytesPerSample = bits / 8;
  const sample = { '1/8': (b, o) => b[o], '2/16': (b, o) => b.readInt16LE(o), '1/16': (b, o) => b.readUInt16LE(o), '3/32': (b, o) => b.readFloatLE(o) }[`${format}/${bits}`];
  if (!sample) throw new Error(`${url}: samples of format ${format} with ${bits} bits are not supported`);

  function unpack(bytes) {
    const rowBytes = block.width * bytesPerSample * bands;
    const raw = compression === NO_COMPRESSION ? bytes
      : compression === LZW ? unpackLzw(bytes, rowBytes * block.height)
        : compression === DEFLATE || compression === OLD_DEFLATE ? inflateSync(bytes) : null;
    if (!raw) throw new Error(`${url}: compression ${compression} is not supported`);
    if (predictor === 1) return raw;
    if (predictor === 2) return undoDifferences(raw, rowBytes, bands, bytesPerSample);
    if (predictor === 3) return undoFloatPredictor(raw, rowBytes, bytesPerSample);
    throw new Error(`${url}: predictor ${predictor} is not supported for ${bits} bits`);
  }

  /** The first band of a window as floats; outside the picture it is NaN. */
  async function window(left, top, columns, rows) {
    const out = new Float32Array(columns * rows).fill(NaN);
    const [x0, x1] = [Math.max(0, left), Math.min(width, left + columns)];
    const [y0, y1] = [Math.max(0, top), Math.min(height, top + rows)];
    if (x0 >= x1 || y0 >= y1) return out;
    const across = Math.ceil(width / block.width);
    const [firstColumn, lastColumn] = [Math.floor(x0 / block.width), Math.floor((x1 - 1) / block.width)];
    const [firstRow, lastRow] = [Math.floor(y0 / block.height), Math.floor((y1 - 1) / block.height)];
    const base = firstRow * across;
    const [offsets, sizes] = [await field(block.offsets, base, (lastRow + 1) * across), await field(block.sizes, base, (lastRow + 1) * across)];
    const wanted = [];
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const k = row * across + column - base;
        if (sizes[k] > 0) wanted.push({ row, column, from: offsets[k], size: sizes[k] });
      }
    }
    for (const run of joinNeighbours(wanted)) {
      const bytes = await read(run.from, run.size);
      for (const { row, column, from, size } of run.blocks) {
        const data = unpack(bytes.subarray(from - run.from, from - run.from + size));
        for (let y = Math.max(y0, row * block.height); y < Math.min(y1, (row + 1) * block.height); y++) {
          for (let x = Math.max(x0, column * block.width); x < Math.min(x1, (column + 1) * block.width); x++) {
            const at = ((y - row * block.height) * block.width + x - column * block.width) * bands * bytesPerSample;
            if (at + bytesPerSample <= data.length) out[(y - top) * columns + x - left] = sample(data, at);
          }
        }
      }
    }
    return out;
  }

  const [scale, tie] = [await field(TAG.pixelScale), await field(TAG.tiePoint)];
  const map = { url, width, height, window, scale, tie, geo: await geoKeys(field) };
  return { ...map, locate: map.geo.size ? locator(map) : null }; // a plain picture of a whole world says nothing about places
}

const GAP_BYTES = 200_000;

/** Blocks that lie next to each other in the file are asked for together. */
function joinNeighbours(blocks) {
  const runs = [];
  for (const block of [...blocks].sort((a, b) => a.from - b.from)) {
    const run = runs.at(-1);
    if (run && block.from - (run.from + run.size) < GAP_BYTES && block.from >= run.from) {
      run.size = Math.max(run.size, block.from + block.size - run.from);
      run.blocks.push(block);
    } else runs.push({ from: block.from, size: block.size, blocks: [block] });
  }
  return runs;
}

function unpackLzw(bytes, expected) {
  const out = Buffer.alloc(expected);
  const [CLEAR, END] = [256, 257];
  let [table, width, length, bit, previous] = [[], 9, 0, 0, null];
  const reset = () => { table = Array.from({ length: 258 }, (_, k) => (k < 256 ? Buffer.from([k]) : Buffer.alloc(0))); width = 9; previous = null; };
  reset();
  while (bit + width <= bytes.length * 8 && length < expected) {
    let code = 0;
    for (let k = 0; k < width; k++, bit++) code = (code << 1) | ((bytes[bit >> 3] >> (7 - (bit & 7))) & 1);
    if (code === END) break;
    if (code === CLEAR) { reset(); continue; }
    const entry = table[code] ?? Buffer.concat([previous, previous.subarray(0, 1)]);
    entry.copy(out, length);
    length += entry.length;
    if (previous) table.push(Buffer.concat([previous, entry.subarray(0, 1)]));
    previous = entry;
    width = table.length >= 2047 ? 12 : table.length >= 1023 ? 11 : table.length >= 511 ? 10 : 9;
  }
  return out;
}

/** Each number, taken as a whole one, is the difference to the same band of the pixel before. */
function undoDifferences(raw, rowBytes, bands, size) {
  const Numbers = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }[size];
  if (!Numbers) throw new Error(`Differences between numbers of ${size} bytes are not supported`);
  const values = new Numbers(new Uint8Array(raw).buffer);
  const perRow = rowBytes / size;
  for (let k = 0; k < values.length; k++) if (k % perRow >= bands) values[k] += values[k - bands];
  return Buffer.from(values.buffer);
}

/** Each row holds the highest bytes of all its numbers first, then the next ones, as differences. */
function undoFloatPredictor(raw, rowBytes, size) {
  const out = Buffer.alloc(raw.length);
  const count = rowBytes / size;
  for (let start = 0; start + rowBytes <= raw.length; start += rowBytes) {
    const row = Buffer.from(raw.subarray(start, start + rowBytes));
    for (let k = 1; k < rowBytes; k++) row[k] = (row[k] + row[k - 1]) & 255;
    for (let k = 0; k < count; k++) for (let b = 0; b < size; b++) out[start + k * size + b] = row[(size - 1 - b) * count + k];
  }
  return out;
}

// ─── Map projection ──────────────────────────────────────────

const KEY = { projection: 3075, standardParallel: 3078, originLongitude: 3080, originLatitude: 3081, falseEasting: 3082, falseNorthing: 3083, centreLongitude: 3088, centreLatitude: 3089, straightLongitude: 3095, radius: 2057 };
const [POLAR_STEREOGRAPHIC, EQUIRECTANGULAR] = [15, 17];

async function geoKeys(field) {
  const [keys, numbers] = [await field(TAG.geoKeys), await field(TAG.geoNumbers)];
  const found = new Map();
  for (let k = 4; k < (keys?.length ?? 0); k += 4) found.set(keys[k], keys[k + 1] === 0 ? keys[k + 3] : numbers?.[keys[k + 3]]);
  return found;
}

/** Latitude and longitude → column and row of the map, both possibly between two pixels. */
function locator({ geo, scale, tie, width }) {
  const get = (...names) => names.map(name => geo.get(KEY[name])).find(value => value !== undefined) ?? 0;
  const radius = get('radius');
  const [centreLongitude, standardParallel] = [get('centreLongitude', 'originLongitude', 'straightLongitude'), get('standardParallel', 'centreLatitude', 'originLatitude')];
  const toPixel = (x, y) => [(x - tie[3]) / scale[0] + tie[0] - 0.5, (tie[4] - y) / scale[1] + tie[1] - 0.5];
  if (get('projection') === EQUIRECTANGULAR) {
    const [perLongitude, turn] = [radius * Math.cos(rad(standardParallel)), 2 * Math.PI * radius * Math.cos(rad(standardParallel)) / scale[0]];
    return (lat, lon) => {
      const [x, y] = toPixel(perLongitude * rad(lon - centreLongitude) + get('falseEasting'), radius * rad(lat) + get('falseNorthing'));
      return [x - Math.round((x - width / 2) / turn) * turn, y]; // the same meridian, a turn away
    };
  }
  if (get('projection') === POLAR_STEREOGRAPHIC) {
    // The latitude in these files is the one where the scale is true
    const trueScaleLatitude = get('originLatitude', 'standardParallel') || -90;
    const pole = Math.sign(trueScaleLatitude);
    const scaleThere = 1 + Math.sin(rad(Math.abs(trueScaleLatitude)));
    const meridian = get('straightLongitude', 'originLongitude', 'centreLongitude');
    return (lat, lon) => {
      const distance = scaleThere * radius * Math.tan(Math.PI / 4 - (pole * rad(lat)) / 2);
      const angle = rad(lon - meridian);
      return toPixel(distance * Math.sin(angle) + get('falseEasting'), -pole * distance * Math.cos(angle) + get('falseNorthing'));
    };
  }
  throw new Error(`Map projection ${get('projection')} is not supported`);
}
