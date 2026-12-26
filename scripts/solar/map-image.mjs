/** Working on global maps as linear-light float images, west to east from 180° W, north up. */

import { readFileSync } from 'fs';
import sharp from 'sharp';
import { luminance, toByte, toLinear } from './true-color.mjs';

const LINEAR = Float32Array.from({ length: 256 }, (_, byte) => toLinear(byte));

/** @typedef {{ width: number, height: number, rgb: Float32Array }} MapImage */

export async function readMap(file, width) {
  const { data } = await sharp(file, { limitInputPixels: false }).removeAlpha().toColourspace('srgb')
    .resize(width, width / 2, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  return { width, height: width / 2, rgb: Float32Array.from(data, byte => LINEAR[byte]) };
}

/** One float band of a FITS map. OPAL's rows run from north to south, unlike most FITS files. */
export function readFits(file) {
  const bytes = readFileSync(file);
  let offset = 0;
  for (;;) {
    const cards = new Map();
    let ended = false;
    while (!ended) {
      for (let k = 0; k < 36; k++) {
        const card = bytes.toString('latin1', offset + k * 80, offset + k * 80 + 80);
        if (card.startsWith('END ')) ended = true;
        else if (card[8] === '=') cards.set(card.slice(0, 8).trim(), card.slice(10).split('/')[0].trim());
      }
      offset += 2880;
    }
    const [width, height, bits] = ['NAXIS1', 'NAXIS2', 'BITPIX'].map(key => Number(cards.get(key) ?? 0));
    if (Number(cards.get('NAXIS')) >= 2) {
      if (bits !== -32) throw new Error(`${file}: expected 32-bit floats, found BITPIX ${bits}`);
      const values = new Float32Array(width * height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) values[y * width + x] = bytes.readFloatBE(offset + (y * width + x) * 4);
      }
      return { width, height, values };
    }
  }
}

/** Turns the map by half a turn, for sources that start at longitude 0. */
export function rollHalf({ width, height, rgb }) {
  const out = new Float32Array(rgb.length);
  const half = (width / 2) * 3;
  for (let y = 0; y < height; y++) {
    const row = y * width * 3;
    out.set(rgb.subarray(row + half, row + width * 3), row);
    out.set(rgb.subarray(row, row + half), row + width * 3 - half);
  }
  return { width, height, rgb: out };
}

/**
 * 1 where the source has no picture: wide areas of pure black or pure white.
 * Lone pixels like that are shadows and highlights. Grown by a few pixels,
 * because pictures fade out at their edges.
 */
export function findGaps(image) {
  const { width, height, rgb } = image;
  const empty = Uint8Array.from({ length: width * height }, (_, k) => {
    const light = luminance([rgb[k * 3], rgb[k * 3 + 1], rgb[k * 3 + 2]]);
    return light < 0.0012 || light > 0.995 ? 1 : 0;
  });
  const reach = Math.max(2, Math.round(width / 512));
  return grow(grow(empty, width, height, reach, 0.55), width, height, reach * 2, 0);
}

/** 1 where more than `share` of the square around a pixel is 1. */
function grow(dark, width, height, reach, share) {
  const gaps = new Uint8Array(dark.length);
  const sums = new Uint32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) { row += dark[y * width + x]; sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row; }
  }
  for (let y = 0; y < height; y++) {
    const [y0, y1] = [Math.max(0, y - reach), Math.min(height, y + reach + 1)];
    for (let x = 0; x < width; x++) {
      const [x0, x1] = [Math.max(0, x - reach), Math.min(width, x + reach + 1)];
      const sum = sums[y1 * (width + 1) + x1] - sums[y0 * (width + 1) + x1] - sums[y1 * (width + 1) + x0] + sums[y0 * (width + 1) + x0];
      if (sum > share * (x1 - x0) * (y1 - y0)) gaps[y * width + x] = 1;
    }
  }
  return gaps;
}

/** Share of the globe, 0 to 1. */
export function gapShare(gaps, width, height) {
  let [missing, total] = [0, 0];
  for (let y = 0; y < height; y++) {
    const area = Math.cos(((y + 0.5) / height - 0.5) * Math.PI);
    for (let x = 0; x < width; x++) { total += area; missing += area * gaps[y * width + x]; }
  }
  return missing / total;
}

/**
 * Fills gaps with a featureless tone that continues the edges: nothing is
 * drawn that was never photographed. (Averages at ever coarser scales.)
 */
export function fillGaps(image, gaps) {
  const { width, height, rgb } = image;
  const levels = [{ width, height, rgb, weight: Float32Array.from(gaps, gap => 1 - gap) }];
  while (levels.at(-1).height > 1) {
    const from = levels.at(-1);
    const to = { width: Math.max(1, from.width >> 1), height: Math.max(1, from.height >> 1) };
    to.rgb = new Float32Array(to.width * to.height * 3);
    to.weight = new Float32Array(to.width * to.height);
    for (let y = 0; y < to.height; y++) for (let x = 0; x < to.width; x++) {
      let total = 0;
      const sum = [0, 0, 0];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const k = Math.min(from.height - 1, y * 2 + dy) * from.width + Math.min(from.width - 1, x * 2 + dx);
        const w = from.weight[k];
        total += w;
        for (let c = 0; c < 3; c++) sum[c] += w * from.rgb[k * 3 + c];
      }
      const k = y * to.width + x;
      to.weight[k] = Math.min(1, total);
      for (let c = 0; c < 3; c++) to.rgb[k * 3 + c] = total > 0 ? sum[c] / total : 0;
    }
    levels.push(to);
  }
  for (let level = levels.length - 2; level >= 0; level--) {
    const [fine, coarse] = [levels[level], levels[level + 1]];
    for (let y = 0; y < fine.height; y++) for (let x = 0; x < fine.width; x++) {
      const k = y * fine.width + x;
      const w = fine.weight[k];
      if (w >= 1) continue;
      const smooth = sampleWrapped(coarse, (x + 0.5) / fine.width, (y + 0.5) / fine.height);
      for (let c = 0; c < 3; c++) fine.rgb[k * 3 + c] = fine.rgb[k * 3 + c] * w + smooth[c] * (1 - w);
    }
  }
  return image;
}

function sampleWrapped({ width, height, rgb }, u, v) {
  const [fx, fy] = [u * width - 0.5, Math.min(height - 1, Math.max(0, v * height - 0.5))];
  const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
  const [tx, ty] = [fx - x0, fy - y0];
  const at = (x, y, c) => rgb[(Math.min(height - 1, y) * width + ((x % width) + width) % width) * 3 + c];
  return [0, 1, 2].map(c => (at(x0, y0, c) * (1 - tx) + at(x0 + 1, y0, c) * tx) * (1 - ty) + (at(x0, y0 + 1, c) * (1 - tx) + at(x0 + 1, y0 + 1, c) * tx) * ty);
}

/** Mean colour as the whole globe reflects it: rows weighted by their area. */
export function meanColor({ width, height, rgb }, gaps) {
  const sum = [0, 0, 0];
  let total = 0;
  for (let y = 0; y < height; y++) {
    const area = Math.cos(((y + 0.5) / height - 0.5) * Math.PI);
    for (let x = 0; x < width; x++) {
      const k = y * width + x;
      if (gaps?.[k]) continue;
      total += area;
      for (let c = 0; c < 3; c++) sum[c] += area * rgb[k * 3 + c];
    }
  }
  return sum.map(x => x / total);
}

export function scaleChannels(image, gains) {
  for (let k = 0; k < image.rgb.length; k++) image.rgb[k] *= gains[k % 3];
  return image;
}

/**
 * Rows of a map in planetographic latitude, moved to where they belong on a
 * sphere that is squashed into the planet's shape.
 */
export function squash({ width, height, rgb }, polarOverEquatorial) {
  const out = new Float32Array(rgb.length);
  for (let y = 0; y < height; y++) {
    const onSphere = (0.5 - (y + 0.5) / height) * Math.PI;
    const graphic = Math.atan(Math.tan(onSphere) / polarOverEquatorial);
    const from = Math.min(height - 1, Math.max(0, (0.5 - graphic / Math.PI) * height - 0.5));
    const [y0, t] = [Math.floor(from), from % 1];
    const y1 = Math.min(height - 1, y0 + 1);
    for (let k = 0; k < width * 3; k++) out[y * width * 3 + k] = rgb[y0 * width * 3 + k] * (1 - t) + rgb[y1 * width * 3 + k] * t;
  }
  return { width, height, rgb: out };
}

export async function writeWebp({ width, height, rgb }, file, quality = 84) {
  const pixels = Buffer.from(Uint8Array.from(rgb, toByte));
  return sharp(pixels, { raw: { width, height, channels: 3 } }).webp({ quality, effort: 5 }).toFile(file);
}
