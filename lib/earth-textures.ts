/**
 * earth-textures.ts
 *
 * Maps for the realistic Earth. The baked NASA maps load at 2K first so the
 * globe appears quickly, then upgrade to 4K; today's clouds arrive separately
 * from NASA GIBS and replace the baked fallback clouds.
 */

import * as THREE from 'three';
import { closeDateLine, DATE_LINE_SHARE, extractCloudMask } from './cloud-mask.mjs';
import { daysAgo, gibsTrueColorUrl } from './gibs';
import { START_MAPS } from './start/maps';
import type { Quality } from './view-store';

export interface EarthMaps {
  day: THREE.Texture;
  /** R = city lights, G = water, B = fallback clouds. */
  masks: THREE.Texture;
}

const loader = new THREE.TextureLoader();

async function loadMaps(size: '2k' | '4k'): Promise<EarthMaps> {
  const [day, masks] = await Promise.all([
    loader.loadAsync(`/textures/earth-day-${size}.jpg`),
    loader.loadAsync(`/textures/earth-masks-${size}.jpg`),
  ]);
  day.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [day, masks]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = 8;
  }
  return { day, masks };
}

/** Calls back with each better set of maps as it becomes available. */
export async function loadEarthMaps(quality: Quality, onMaps: (maps: EarthMaps) => void): Promise<void> {
  onMaps(await loadMaps('2k'));
  if (quality === 'high') onMaps(await loadMaps('4k'));
}

// ─── Today's clouds ──────────────────────────────────────────

const CLOUD_WIDTH = 2048;
const CLOUD_HEIGHT = 1024;
const STRIP_WIDTH = CLOUD_WIDTH * DATE_LINE_SHARE;
const STRIP_BBOX = `-90,-180,90,${-180 + 360 * DATE_LINE_SHARE}`;
/** The winter pole alone is ~15% dark; more means the mosaic is incomplete. */
const MAX_MISSING = 0.3;
const DAYS_TO_TRY = [1, 2, 3];

export interface LiveClouds {
  texture: THREE.Texture;
  /** Date of the satellite pass, YYYY-MM-DD. */
  date: string;
}

/** The picture at `drawnWidth`, or only its left part if `width` is less. */
async function loadPixels(url: string, width: number, drawnWidth = width): Promise<Uint8ClampedArray> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = CLOUD_HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D canvas unavailable');
  context.drawImage(image, 0, 0, drawnWidth, CLOUD_HEIGHT);
  return context.getImageData(0, 0, width, CLOUD_HEIGHT).data;
}

/** Bundled clouds, for wherever a photo has no data. */
const cloudChannel = (masks: Uint8ClampedArray): Uint8Array => Uint8Array.from({ length: masks.length / 4 }, (_, i) => masks[i * 4 + 2]);

async function loadDateLineStrip(date: string): Promise<Uint8Array> {
  const [photo, ground, masks] = await Promise.all([
    loadPixels(gibsTrueColorUrl(date, STRIP_BBOX, STRIP_WIDTH, CLOUD_HEIGHT), STRIP_WIDTH),
    loadPixels(START_MAPS.day, STRIP_WIDTH, CLOUD_WIDTH),
    loadPixels(START_MAPS.masks, STRIP_WIDTH, CLOUD_WIDTH),
  ]);
  return extractCloudMask(photo, ground, cloudChannel(masks)).mask;
}

export async function loadLiveClouds(): Promise<LiveClouds | null> {
  try {
    const [ground, masks] = await Promise.all([
      loadPixels(START_MAPS.day, CLOUD_WIDTH),
      loadPixels(START_MAPS.masks, CLOUD_WIDTH),
    ]);
    const fallback = cloudChannel(masks);

    for (const days of DAYS_TO_TRY) {
      const date = daysAgo(days);
      // NASA's server can fail for one day and have the day before
      const photo = await loadPixels(gibsTrueColorUrl(date, '-90,-180,90,180', CLOUD_WIDTH, CLOUD_HEIGHT), CLOUD_WIDTH).catch(() => null);
      if (!photo) continue;
      const { mask, missing } = extractCloudMask(photo, ground, fallback);
      if (missing > MAX_MISSING) continue;
      try {
        closeDateLine(mask, await loadDateLineStrip(daysAgo(days + 1)), CLOUD_WIDTH, STRIP_WIDTH);
      } catch (err) {
        console.warn('[SKYPORT] The clouds keep their edge at the date line:', err);
      }
      return { texture: createMaskTexture(mask), date };
    }
  } catch (err) {
    console.warn('[SKYPORT] Live clouds unavailable, using the bundled map:', err);
  }
  return null;
}

function createMaskTexture(mask: Uint8Array): THREE.Texture {
  // Image rows run north to south, texture rows south to north
  const flipped = new Uint8Array(mask.length);
  for (let y = 0; y < CLOUD_HEIGHT; y++) {
    flipped.set(mask.subarray(y * CLOUD_WIDTH, (y + 1) * CLOUD_WIDTH), (CLOUD_HEIGHT - 1 - y) * CLOUD_WIDTH);
  }
  const texture = new THREE.DataTexture(flipped, CLOUD_WIDTH, CLOUD_HEIGHT, THREE.RedFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
