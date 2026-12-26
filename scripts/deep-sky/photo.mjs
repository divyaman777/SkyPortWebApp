/** Reads a photo of the deep sky, without the glow of the night sky behind it, and says where it lies. */

import sharp from 'sharp';
import { project, unproject } from './plate-solve.mjs';

export const WHOLE = [0, 0, 1, 1];
const DARK_SHARE = 0.03; // of the pixels are taken to be empty sky
const PADDING = 3; // of 255; mosaics with uneven edges are padded with black
const MOST_GLOW = 26; // of 255; a photo filled by a nebula has no empty sky to measure

/** Brightness of the empty sky, per channel. */
async function skyGlow(photo) {
  const { data, info } = await photo.clone().resize(400).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return [0, 1, 2].map(channel => {
    const values = Array.from({ length: info.width * info.height }, (_, i) => data[i * info.channels + channel])
      .filter(value => value > PADDING)
      .sort((a, b) => a - b);
    return Math.min(MOST_GLOW, values[Math.floor(values.length * DARK_SHARE)] ?? 0);
  });
}

/** @param crop the part to keep, as shares [left, top, right, bottom] */
export async function preparePhoto(file, [left, top, right, bottom]) {
  const { width, height } = await sharp(file).metadata();
  const region = {
    left: Math.round(left * width), top: Math.round(top * height),
    width: Math.round((right - left) * width), height: Math.round((bottom - top) * height),
  };
  const cropped = sharp(await sharp(file).extract(region).toColourspace('srgb').removeAlpha().png({ compressionLevel: 1 }).toBuffer());
  const gains = (await skyGlow(cropped)).map(glow => [255 / (255 - glow), (-glow * 255) / (255 - glow)]);
  return cropped.linear(gains.map(([gain]) => gain), gains.map(([, offset]) => offset));
}

/** Where the kept part of the photo lies. */
export function placeOnSky({ ra, dec, width, height, north }, [left, top, right, bottom]) {
  const turn = (north * Math.PI) / 180;
  const [x, y] = [((left + right) / 2 - 0.5) * width, ((top + bottom) / 2 - 0.5) * height];
  const centre = unproject({ x: Math.cos(turn) * x - Math.sin(turn) * y, y: Math.sin(turn) * x + Math.cos(turn) * y }, { ra, dec });
  const round = value => Number(value.toFixed(4));
  return { ra: round(centre.ra), dec: round(centre.dec), width: round(width * (right - left)), height: round(height * (bottom - top)), north };
}

/** Where a star is in the photo: shares of its width and height from the top left. */
export function placeInPhoto(star, { ra, dec, width, height, north }) {
  const turn = (north * Math.PI) / 180;
  const { x, y } = project(star, { ra, dec });
  return { u: (Math.cos(turn) * x + Math.sin(turn) * y) / width + 0.5, v: (-Math.sin(turn) * x + Math.cos(turn) * y) / height + 0.5 };
}
