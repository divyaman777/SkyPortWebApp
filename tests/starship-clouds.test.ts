import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cloudAt, cloudFile, CLOUDS, type CloudName } from '@/lib/starship/clouds';
import type { FlightData } from '@/lib/starship/flight';

const { times } = JSON.parse(readFileSync('public/data/starship-flight-16.json', 'utf8')) as FlightData;
const NAMES = Object.keys(CLOUDS) as CloudName[];
const SHEET_WIDTH = 1728;

/** Rows of a sheet: steam, light at half of its size, motion and free way at a quarter. */
function sheetHeight([x, y, z]: readonly [number, number, number]): number {
  const rows = (coarser: number, values: number) => Math.ceil(((z / coarser) * values) / Math.floor(SHEET_WIDTH / (x / coarser))) * (y / coarser);
  return rows(1, 1) + rows(2, 4) + rows(4, 4) + rows(4, 1);
}

describe('the clouds at the pad', () => {
  it.each(NAMES)('%s has a file of the right size for every moment', async name => {
    const { times: moments, cells } = CLOUDS[name];
    for (const k of moments.keys()) {
      const file = `public${cloudFile(name, k)}`;
      expect(existsSync(file), file).toBe(true);
      expect(await sharp(file).metadata(), file).toMatchObject({ width: SHEET_WIDTH, height: sheetHeight(cells) });
    }
  });

  it.each(NAMES)('%s has its moments in order', name => {
    const { times: moments } = CLOUDS[name];
    expect([...moments].sort((a, b) => a - b)).toEqual(moments);
  });

  it('stand there at the launch and at both catches, and not in between', () => {
    expect(cloudAt(times.liftoff)?.name).toBe('launch');
    expect(cloudAt(times.boosterCatch)?.name).toBe('booster');
    expect(cloudAt(times.shipCatch)?.name).toBe('ship');
    for (const time of [-60, 200, 3600, 81_000]) expect(cloudAt(time)).toBeNull();
  });

  it('go from one moment to the next without a jump, and end softly', () => {
    for (const name of NAMES) {
      const { times: moments, fading } = CLOUDS[name];
      for (const [k, time] of moments.slice(0, -1).entries()) {
        const [start, end] = [cloudAt(time + 1e-6)!, cloudAt(moments[k + 1] - 1e-6)!];
        expect(start).toMatchObject({ before: k, after: k + 1 });
        expect(start.share).toBeCloseTo(0, 3);
        expect(end.share).toBeCloseTo(1, 3);
      }
      expect(cloudAt(moments.at(-1)! + fading - 0.1)?.strength ?? 0).toBeLessThan(0.01);
    }
  });

  it('only grow older', () => {
    for (const name of NAMES) {
      const { times: moments, fading } = CLOUDS[name];
      let age = 0;
      for (let time = moments[0]; time < moments.at(-1)! + fading; time += 0.5) {
        const now = cloudAt(time);
        if (!now) continue;
        expect(now.age).toBeGreaterThanOrEqual(age);
        age = now.age;
      }
      expect(age).toBeGreaterThan(0.7);
    }
  });
});
