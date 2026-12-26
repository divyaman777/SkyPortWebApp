/**
 * cloud-mask.mjs
 *
 * Turns a true-colour satellite mosaic (NASA GIBS / VIIRS) into a cloud-cover
 * mask. Plain JS because it runs in two places: the browser (today's clouds,
 * lib/earth-textures.ts) and scripts/build-earth-textures.mjs (the bundled
 * fallback), and both must produce the same look.
 */

/** Below this summed RGB a pixel holds no data (polar night, swath gaps). */
const NO_DATA_SUM = 14;

/** Cloud brightness ramp: fully clear below LOW, fully opaque above HIGH. */
const LOW = 0.27;
const HIGH = 1.02;

/**
 * @param {Uint8ClampedArray | Uint8Array | Buffer} photo  true-colour mosaic, RGBA
 * @param {Uint8ClampedArray | Uint8Array | Buffer} ground cloud-free map, RGBA, same size
 * @param {Uint8ClampedArray | Uint8Array | Buffer | null} fallback single-channel
 *   mask, same size, used where the photo has no data
 * @returns {{ mask: Uint8Array, missing: number }} mask 0..255, and the share
 *   of pixels (0..1) that had no data
 */
export function extractCloudMask(photo, ground, fallback) {
  const count = photo.length / 4;
  const mask = new Uint8Array(count);
  let missing = 0;

  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const r = photo[o], g = photo[o + 1], b = photo[o + 2];

    if (r + g + b < NO_DATA_SUM) {
      missing++;
      mask[i] = fallback ? fallback[i] : 0;
      continue;
    }

    // Clouds are bright AND colourless; deserts are bright but coloured.
    const darkest = Math.min(r, g, b) / 255;
    const brightest = Math.max(r, g, b) / 255;
    const saturation = brightest > 0 ? (brightest - darkest) / brightest : 0;
    const whiteness = darkest * (1 - 0.8 * saturation);

    // Ice sheets are as white as clouds, so only count what is brighter than
    // the cloud-free map of the same place.
    const groundWhiteness =
      Math.min(ground[o], ground[o + 1], ground[o + 2]) / 255;
    const t = (whiteness - LOW - groundWhiteness * 0.55) / (HIGH - LOW);
    const clamped = Math.max(0, Math.min(1, t));
    mask[i] = Math.round(255 * clamped * clamped * (3 - 2 * clamped));
  }

  return { mask, missing: missing / count };
}

/** Width of the strip that is blended at the date line, as a share of the whole map (33.75 degrees). */
export const DATE_LINE_SHARE = 3 / 32;

/**
 * A daily mosaic begins and ends at the date line, so the clouds on its two
 * sides are a day apart and meet in a hard edge. The day before continues the
 * eastern hemisphere across that line; from there it fades into the day itself.
 *
 * @param {Uint8Array} mask  the whole map, changed in place
 * @param {Uint8Array} dayBefore  its westernmost strip, from the mosaic of the day before
 * @param {number} width  of the map
 * @param {number} stripWidth  of the strip, same height
 */
export function closeDateLine(mask, dayBefore, width, stripWidth) {
  for (let row = 0; row * width < mask.length; row++) {
    for (let x = 0; x < stripWidth; x++) {
      const t = x / stripWidth;
      const share = t * t * (3 - 2 * t);
      const i = row * width + x;
      mask[i] = Math.round(mask[i] * share + dayBefore[row * stripWidth + x] * (1 - share));
    }
  }
}
