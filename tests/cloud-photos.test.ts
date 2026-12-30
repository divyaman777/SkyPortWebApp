import { describe, expect, it } from 'vitest';
import { cloudKey, cloudPhotos, cloudsOver } from '@/lib/ride/cloud-photos';

const [WEST, EAST] = [cloudPhotos('2026-12-21', 'NOAA21'), cloudPhotos('2026-12-21', 'NOAA20')];
const clouds = { west: WEST, east: EAST, between: [141, 144] as const };
/** The square of a map level that holds a meridian. */
const squareAt = (z: number, degrees: number) => ({ z, x: Math.floor(((degrees + 180) / 360) * 2 ** z), y: 0 });

describe('the clouds of two satellites', () => {
  it('are those of one of them on either side of the change', () => {
    expect(cloudsOver(squareAt(8, 135), clouds).photos).toEqual([WEST]);
    expect(cloudsOver(squareAt(8, 150), clouds).photos).toEqual([EAST]);
  });

  it('are both where they fade into each other, from the same meridians in every square', () => {
    for (const z of [4, 6, 8]) {
      const square = squareAt(z, 142.5);
      const { photos, fade } = cloudsOver(square, clouds);
      expect(photos).toEqual([WEST, EAST]);
      expect(fade.map(share => ((square.x + share) / 2 ** z) * 360 - 180)).toEqual(clouds.between.map(degrees => expect.closeTo(degrees, 6)));
    }
  });

  it('leave no square without clouds and none with a sudden change', () => {
    for (let x = 0; x < 2 ** 8; x++) {
      const { photos, fade: [from, to] } = cloudsOver({ z: 8, x, y: 0 }, clouds);
      expect(photos.includes(WEST)).toBe(to > 0);
      expect(photos.includes(EAST)).toBe(from < 1);
      expect(photos.length).toBeGreaterThan(0);
    }
  });

  it('are the same photos everywhere if there is only one satellite', () => {
    expect(cloudsOver(squareAt(8, 142), WEST).photos).toEqual([WEST]);
    expect(cloudKey(WEST)).toBe(WEST);
    expect(cloudKey(clouds)).not.toBe(cloudKey({ ...clouds, between: [140, 144] }));
  });
});
