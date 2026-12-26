import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { shapeOf } from '@/lib/solar/clouds';
import { DEEP_SKY, getDeepSkyObject, photoAxes, photoHalfSize } from '@/lib/solar/deep-sky';
import { formatLightYears, formatSkyWidth } from '@/lib/solar/format';

const RADIANS = Math.PI / 180;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const direction = (ra: number, dec: number): Vec3 =>
  [Math.cos(dec * RADIANS) * Math.cos(ra * RADIANS), Math.cos(dec * RADIANS) * Math.sin(ra * RADIANS), Math.sin(dec * RADIANS)];

/** Where on the photo something in the sky is: shares from its left and top edge. */
function onPhoto(id: string, ra: number, dec: number): [number, number] {
  const object = getDeepSkyObject(id)!;
  const { towards, right, up } = photoAxes(object);
  const [halfWidth, halfHeight] = photoHalfSize(object);
  const at = direction(ra, dec);
  const depth = dot(at, towards);
  return [(dot(at, right) / depth / halfWidth + 1) / 2, (1 - dot(at, up) / depth / halfHeight) / 2];
}

describe('photos of the deep sky', () => {
  // Read off the photos by eye; the coordinates are the J2000 ones from SIMBAD
  it.each([
    ['the Trapezium stars', 'm42', 83.8188, -5.3897, [0.39, 0.39]],
    ['Alcyone, the brightest of the Pleiades', 'm45', 56.8712, 24.1051, [0.505, 0.18]],
    ['the core of Andromeda', 'm31', 10.6847, 41.2690, [0.51, 0.55]],
    ['the core of M81', 'm81', 148.8882, 69.0653, [0.72, 0.47]],
    ['the core of M82', 'm81', 148.9685, 69.6797, [0.24, 0.5]],
    ['the star in the Ring Nebula', 'm57', 283.3963, 33.0291, [0.465, 0.51]],
    ['the Horsehead', 'horsehead', 85.2458, -2.4583, [0.48, 0.5]],
  ])('%s is where the photo shows it', (_, id, ra, dec, [x, y]) => {
    const [shownX, shownY] = onPhoto(id, ra, dec);
    expect(Math.abs(shownX - x)).toBeLessThan(0.04);
    expect(Math.abs(shownY - y)).toBeLessThan(0.06);
  });

  it('is never mirrored: to its right, the photo and the sky agree', () => {
    for (const object of DEEP_SKY) {
      const { towards, right, up } = photoAxes(object);
      const backwards: Vec3 = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]];
      expect(dot(backwards, towards)).toBeCloseTo(-1, 9);
    }
  });

  it('has a picture, a credit and a source for everything', () => {
    for (const { id, credit, page, facts, note } of DEEP_SKY) {
      expect(existsSync(resolve(__dirname, `../public/textures/deep-sky/${id}.webp`)), id).toBe(true);
      expect(credit).not.toBe('');
      expect(note).not.toBe('');
      expect(page).toMatch(/^https:\/\/(www\.eso\.org|noirlab\.edu|science\.nasa\.gov)\//);
      expect(facts, id).toMatch(/^https:\/\/(arxiv\.org|gea\.esac\.esa\.int|people\.smp\.uq\.edu\.au|www\.eso\.org|noirlab\.edu|science\.nasa\.gov)\//);
    }
  });

  it('shares no id with a world, because links use both', () => {
    expect(DEEP_SKY.filter(({ id }) => getBody(id))).toEqual([]);
    expect(new Set(DEEP_SKY.map(({ id }) => id)).size).toBe(DEEP_SKY.length);
  });

  it('was measured from enough stars to be sure', () => {
    const measured = JSON.parse(readFileSync(resolve(__dirname, '../scripts/deep-sky/measured.json'), 'utf8')) as Record<string, { stars: number; errorArcsec: number }>;
    for (const { stars, errorArcsec } of Object.values(measured)) {
      expect(stars).toBeGreaterThanOrEqual(15);
      expect(errorArcsec).toBeLessThan(10);
    }
  });
});

describe('shapes of the deep sky', () => {
  it('has a shape for everything, and says where it is from', () => {
    for (const { id } of DEEP_SKY) {
      const cloud = shapeOf(id);
      expect(cloud, id).toBeDefined();
      expect(['measured', 'model', 'estimate']).toContain(cloud!.basis);
      expect(cloud!.why.length, id).toBeGreaterThan(30);
      expect(cloud!.source).toMatch(/^https:\/\//);
    }
  });
});

describe('sizes and distances in words', () => {
  it('writes light-years', () => {
    expect(formatLightYears(445)).toBe('445 light-years');
    expect(formatLightYears(163000)).toBe('163,000 light-years');
    expect(formatLightYears(2.5e6)).toBe('2.5 million light-years');
  });

  it('compares widths with the full Moon', () => {
    expect(formatSkyWidth(3.5)).toBe('3.5 arcminutes, 0.11 × the full Moon');
    expect(formatSkyWidth(31)).toBe('31 arcminutes, 1 × the full Moon');
    expect(formatSkyWidth(174)).toBe('2.9°, 5.6 × the full Moon');
  });
});
