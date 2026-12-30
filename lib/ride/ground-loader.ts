/**
 * ground-loader.ts
 *
 * Downloads the squares of ground that a ride passes over: photos without
 * clouds (Copernicus Sentinel-2, mosaic by EOX), measured heights (Terrain
 * Tiles on AWS), yesterday's clouds and the lamps of the night (NASA GIBS; Black
 * Marble, from the Suomi NPP satellite, 2016). All are asked for by
 * the numbers of map squares around a listed city, never by a visitor's place.
 */

import { daysAgo } from '@/lib/gibs';
import { DownloadLine } from './download-line';
import { TILE_PIXELS, tileKey, type Tile } from './ground-tiles';

export type GroundLayer = 'photo' | 'heights' | 'clouds' | 'lights';

/** Where most of the pictures come from: worth connecting to before the first one is known. */
export const PHOTO_HOST = 'https://tiles.maps.eox.at';

export const LAST_CLOUD_ZOOM = 8;
/** Clouds this coarse are loaded for every square first, and stand in for finer ones that are late. */
export const FIRST_CLOUD_ZOOM = 4;
/** The satellite sees 500 metres of the night in one pixel. */
export const LAST_LIGHTS_ZOOM = 8;
export const LAST_HEIGHT_ZOOM = 11;
/** One square of heights serves the photos of three levels further in: 32 heights along each side. */
export const HEIGHT_ZOOMS_OUT = 3;

/** Pictures of the last day but one always cover the whole Earth; those of yesterday may still have gaps. */
const CLOUD_DAYS_AGO = 2;
export const cloudDate = (): string => daysAgo(CLOUD_DAYS_AGO);
/** All photos that one satellite took of the sunlit Earth on a day, YYYY-MM-DD. */
export const cloudPhotos = (date: string, satellite: 'NOAA20' | 'NOAA21' = 'NOAA20'): string => `VIIRS_${satellite}_CorrectedReflectance_TrueColor/default/${date}`;
export const cloudDay = (): Date => new Date(`${cloudDate()}T12:00:00Z`);

const ADDRESS: Record<GroundLayer, (tile: Tile, photos?: string) => string> = {
  photo: ({ z, x, y }) => `${PHOTO_HOST}/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`,
  heights: ({ z, x, y }) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
  clouds: ({ z, x, y }, photos) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${photos}/GoogleMapsCompatible_Level9/${z}/${y}/${x}.jpg`,
  lights: ({ z, x, y }) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`,
};

/**
 * Each service has its own line, so that the slow one with the heights holds nobody up.
 * EOX blocks sudden crowds for a while and asks websites to spread their downloads (cloudless.eox.at/documentation/faq).
 */
const newLines = (): Record<GroundLayer, DownloadLine> => ({
  photo: new DownloadLine(20, 8), heights: new DownloadLine(6, 6), clouds: new DownloadLine(20, 20), lights: new DownloadLine(10, 10),
});
const ATTEMPTS = 2;
const PATIENCE_MS = 12_000;
/** A file that got lost is asked for again, each time after a longer pause. */
const FIRST_PAUSE_MS = 1500;
const LONGEST_PAUSE_MS = 60_000;
/** Answers that will be the same next time: there is no such file. */
const NOT_THERE = [400, 404, 410];

export interface GroundPiece {
  layer: GroundLayer;
  tile: Tile;
  /** Which ones, if there is a choice: see `cloudPhotos`. */
  photos?: string;
}
export const pieceKey = ({ layer, tile, photos = '' }: GroundPiece): string => `${layer}/${photos}/${tileKey(tile)}`;

interface Loss { times: number; askAgainAt: number }

/** Holds the files as they came: a picture is only unpacked shortly before it is seen. */
export class GroundLoader {
  private readonly files = new Map<string, Promise<Blob | null>>();
  private readonly losses = new Map<string, Loss>();
  private readonly lines = newLines();
  private readonly ending = new AbortController();

  /**
   * Null if it cannot be had just now. Asking twice downloads once, unless it got lost a while ago.
   * @param isUrgent for what is seen soon: goes before everything that is only fetched for later
   */
  file(piece: GroundPiece, isUrgent = false): Promise<Blob | null> {
    const key = pieceKey(piece);
    const known = this.files.get(key);
    if (known && !this.isDueAgain(key)) {
      if (isUrgent) this.lines[piece.layer].hurry(key);
      return known;
    }
    const file = this.download(piece, key, isUrgent);
    this.files.set(key, file);
    return file;
  }

  /** One of the services does not answer just now. */
  get isInTrouble(): boolean {
    return Object.values(this.lines).some(line => line.isInTrouble);
  }

  private isDueAgain(key: string): boolean {
    const loss = this.losses.get(key);
    return loss !== undefined && performance.now() >= loss.askAgainAt;
  }

  private async download({ layer, tile, photos }: GroundPiece, key: string, isUrgent: boolean): Promise<Blob | null> {
    const timesBefore = this.losses.get(key)?.times ?? 0;
    this.losses.delete(key); // it is on its way again
    const url = ADDRESS[layer](tile, photos);
    let asked = 0;
    const ask = () => {
      asked++;
      return this.request(url);
    };
    // Whoever was sent home without having asked does not get in line again
    for (let attempt = 1; attempt <= ATTEMPTS && asked === attempt - 1; attempt++) {
      const answer = await this.lines[layer].run(key, isUrgent, ask);
      if (answer === 'not there') {
        this.losses.set(key, { times: timesBefore, askAgainAt: Infinity });
        return null;
      }
      if (answer) return answer;
    }
    const pause = Math.min(LONGEST_PAUSE_MS, FIRST_PAUSE_MS * 2 ** timesBefore);
    this.losses.set(key, { times: timesBefore + Math.min(1, asked), askAgainAt: performance.now() + pause });
    return null;
  }

  private async request(url: string): Promise<Blob | 'not there' | null> {
    // By hand, because AbortSignal.any() is too new for many phones
    const tooSlow = new AbortController();
    const stop = () => tooSlow.abort();
    const timer = setTimeout(stop, PATIENCE_MS);
    this.ending.signal.addEventListener('abort', stop);
    try {
      const response = await fetch(url, { signal: tooSlow.signal });
      if (NOT_THERE.includes(response.status)) return 'not there';
      return response.ok ? await response.blob() : null;
    } catch {
      return null; // no network, or too slow
    } finally {
      clearTimeout(timer);
      this.ending.signal.removeEventListener('abort', stop);
    }
  }

  dispose(): void {
    this.ending.abort();
    for (const line of Object.values(this.lines)) line.close();
    this.files.clear();
  }
}

const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;
/** Rings around a point, in pixels, and the steepest rise to it that is still believed. */
const CHECKS = [{ radius: 6, steepest: 0.8 }, { radius: 3, steepest: 1.1 }];
const ALWAYS_BELIEVED = 90; // metres

/**
 * The radar that measured the heights left false needles and pits, thousands of
 * metres high, where its echo was lost. They are replaced by the land around them.
 */
export function removeSpikes(heights: Float32Array, side: number, metresPerPixel: number): Float32Array {
  let current = heights;
  const around = new Float32Array(RING.length); // one for all points: there are 65,000 of them in a picture
  const clamp = (place: number) => Math.min(side - 1, Math.max(0, place));
  for (const { radius, steepest } of CHECKS) {
    const limit = ALWAYS_BELIEVED + radius * metresPerPixel * steepest;
    const checked = current.slice();
    for (let row = 0; row < side; row++) {
      for (let column = 0; column < side; column++) {
        for (let i = 0; i < RING.length; i++) {
          around[i] = current[clamp(row + RING[i][1] * radius) * side + clamp(column + RING[i][0] * radius)];
        }
        around.sort();
        const middle = (around[3] + around[4]) / 2;
        const k = row * side + column;
        if (Math.abs(current[k] - middle) > limit) checked[k] = middle;
      }
    }
    current = checked;
  }
  return current;
}

/** Heights in metres, row by row from the north. The sea is flat. */
export async function readHeights(file: Blob, metresPerPixel: number): Promise<Float32Array> {
  // The numbers are stored as colours, so nothing may "correct" them
  const picture = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE_PIXELS;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D canvas unavailable');
  context.drawImage(picture, 0, 0);
  picture.close();
  const { data } = context.getImageData(0, 0, TILE_PIXELS, TILE_PIXELS);
  const metres = Float32Array.from({ length: TILE_PIXELS ** 2 }, (_, i) => Math.max(0, data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768));
  return removeSpikes(metres, TILE_PIXELS, metresPerPixel);
}

/** Between the four nearest heights; `column` and `row` from 0 to 1 across the square. */
export function heightAt(heights: Float32Array, column: number, row: number): number {
  const place = (share: number) => Math.min(TILE_PIXELS - 1.001, Math.max(0, share * TILE_PIXELS - 0.5));
  const [x, y] = [place(column), place(row)];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - left, y - top];
  const at = (r: number, c: number) => heights[r * TILE_PIXELS + c];
  return (at(top, left) * (1 - u) + at(top, left + 1) * u) * (1 - v) + (at(top + 1, left) * (1 - u) + at(top + 1, left + 1) * u) * v;
}
