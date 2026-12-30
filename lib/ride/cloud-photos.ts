/**
 * cloud-photos.ts
 *
 * A satellite photographs the clouds in strips, one on each orbit. Where two
 * strips meet, 100 minutes lie between them, and a straight cut goes through
 * the clouds. Another satellite has its cuts elsewhere: a scene that flies over
 * a cut of the first can go on with the photos of the second.
 */

import { TILE_PIXELS, type Tile } from './ground-tiles';

/** All photos that one satellite took of the sunlit Earth on a day, YYYY-MM-DD. */
export const cloudPhotos = (date: string, satellite: 'NOAA20' | 'NOAA21' = 'NOAA20'): string => `VIIRS_${satellite}_CorrectedReflectance_TrueColor/default/${date}`;

/** Photos of two satellites. The first ones fade into the second between two meridians, degrees east. */
export interface TwoSatellites { west: string; east: string; between: readonly [from: number, to: number] }
export type Clouds = string | TwoSatellites;

export const cloudKey = (clouds: Clouds): string => (typeof clouds === 'string' ? clouds : `${clouds.west} ${clouds.between.join('–')} ${clouds.east}`);

export interface CloudsOfTile {
  /** One name of photos, or two where they fade into each other. */
  photos: string[];
  /** Where that begins and ends, as shares of the way from the west edge of the square to the east. */
  fade: readonly [from: number, to: number];
}

export function cloudsOver({ z, x }: Tile, clouds: Clouds): CloudsOfTile {
  if (typeof clouds === 'string') return { photos: [clouds], fade: [0, 1] };
  const across = (degrees: number) => ((degrees + 180) / 360) * 2 ** z - x;
  const [from, to] = clouds.between.map(across);
  return { photos: [...(to > 0 ? [clouds.west] : []), ...(from < 1 ? [clouds.east] : [])], fade: [from, to] };
}

/** One picture out of two of the same square. */
export async function fadePhotos([west, east]: readonly Blob[], [from, to]: CloudsOfTile['fade']): Promise<HTMLCanvasElement> {
  const [under, over] = await Promise.all([west, east].map(async file => {
    const picture = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TILE_PIXELS;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas unavailable');
    context.drawImage(picture, 0, 0);
    picture.close();
    return context;
  }));
  const share = over.createLinearGradient(from * TILE_PIXELS, 0, to * TILE_PIXELS, 0);
  share.addColorStop(0, 'transparent');
  share.addColorStop(1, 'black');
  over.globalCompositeOperation = 'destination-in';
  over.fillStyle = share;
  over.fillRect(0, 0, TILE_PIXELS, TILE_PIXELS);
  under.drawImage(over.canvas, 0, 0);
  return under.canvas;
}
