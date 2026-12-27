import { existsSync, readFileSync, readdirSync } from 'fs';
import { gunzipSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import { skyRadiance, sunIrradiance } from '@/lib/sites/atmosphere';
import { CLOSE_SIDE, CloseGround, roofAt, type CloseNotes } from '@/lib/sites/closeup';
import { curvatureDrop, HORIZON_SIDE } from '@/lib/sites/horizon';
import { lightAt } from '@/lib/sites/light';
import { triangulate } from '@/lib/sites/triangulate';

const DEGREE = Math.PI / 180;
const brightness = ([r, g, b]: readonly number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe('daylight', () => {
  it('loses blue light first, and more of it the lower the Sun stands', () => {
    const [high, low] = [90, 10].map(altitude => sunIrradiance(0, altitude * DEGREE));
    expect(high[0]).toBeGreaterThan(high[1]);
    expect(high[1]).toBeGreaterThan(high[2]);
    expect(low[2] / low[0]).toBeLessThan(high[2] / high[0]);
  });

  it('gives a sixth of its light through the sky on a clear day, as measured outdoors', () => {
    const { sky, sun } = lightAt(50, 0);
    const [fromSky, fromSun] = [brightness(sky.irradiance), brightness(sun) * Math.sin(50 * DEGREE)];
    expect(fromSky / (fromSky + fromSun)).toBeGreaterThan(0.1);
    expect(fromSky / (fromSky + fromSun)).toBeLessThan(0.2);
  });

  it('makes the sky blue overhead and pale at the horizon', () => {
    const [overhead, horizon] = [80, 1].map(altitude => skyRadiance(0, 45 * DEGREE, altitude * DEGREE, 90 * DEGREE));
    expect(overhead[2] / overhead[0]).toBeGreaterThan(3);
    expect(horizon[2] / horizon[0]).toBeLessThan(1.6);
    expect(brightness(horizon)).toBeGreaterThan(brightness(overhead));
  });

  it('has a darker sky on a high mountain', () => {
    const [low, high] = [0, 4.2].map(height => brightness(skyRadiance(height, 45 * DEGREE, 60 * DEGREE, 120 * DEGREE)));
    expect(high).toBeLessThan(low * 0.6);
  });

  it('ends when the Sun has set, and the eye makes up for part of the dusk', () => {
    expect(sunIrradiance(0, -3 * DEGREE)).toEqual([0, 0, 0]);
    const received = (altitude: number) => {
      const { sky, sun } = lightAt(altitude, 0);
      return brightness(sky.irradiance) + brightness(sun) * Math.max(0, Math.sin(altitude * DEGREE));
    };
    expect(received(45)).toBeGreaterThan(2.6);
    expect(received(45)).toBeLessThan(3.6);
    expect(received(-4)).toBeLessThan(received(5));
    expect(lightAt(10, 0).darkness).toBe(0);
    expect(lightAt(-20, 0).darkness).toBe(1);
  });
});

describe('the mesh of the ground', () => {
  const side = 65;
  const heightsOf = (f: (x: number, y: number) => number) => Float32Array.from({ length: side * side }, (_, k) => f(k % side, Math.floor(k / side)));

  it('needs two triangles for flat land', () => {
    expect(triangulate(heightsOf(() => 3), side, 0.1).triangles).toHaveLength(6);
  });

  it('covers the whole square once, and stays within the error it was given', () => {
    const heights = heightsOf((x, y) => 6 * Math.sin(x / 9) * Math.cos(y / 7));
    const { points, triangles } = triangulate(heights, side, 0.2);
    let area = 0;
    let worst = 0;
    for (let k = 0; k < triangles.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(i => points[triangles[k + i]]);
      const at = (point: number) => [point % side, Math.floor(point / side), heights[point]];
      const [[ax, ay, ah], [bx, by, bh], [cx, cy, ch]] = [at(a), at(b), at(c)];
      area += Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2;
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      if (Number.isInteger(mx) && Number.isInteger(my)) worst = Math.max(worst, Math.abs(heights[my * side + mx] - (ah + bh) / 2));
      expect(Number.isFinite(ch)).toBe(true);
    }
    expect(area).toBe((side - 1) ** 2);
    expect(worst).toBeLessThan(0.45);
  });
});

describe('the measured close ground', () => {
  const notes: CloseNotes = {
    at: [100, 50], size: 512, photo: { credit: '', date: '' }, scan: { name: '', year: '' }, trees: [],
    things: [
      { outline: [[0, 0], [20, 0], [20, 10], [0, 10]], top: 9, peak: 9, low: 9, ground: 1 },
      { round: [-50, -50, 5], top: 15, peak: 16, low: 15, ground: 1 },
    ],
  };
  // Rises 1 cm per metre towards the east
  const steps = Int16Array.from({ length: CLOSE_SIDE ** 2 }, (_, k) => (k === 0 ? 0 : k % CLOSE_SIDE === 0 ? -(CLOSE_SIDE - 1) : 1));
  const ground = new CloseGround('test', notes, new Uint8Array(steps.buffer));

  it('gives heights between the measured points', () => {
    expect(ground.heightAt(100, 50)).toBeCloseTo(2.56, 3);
    expect(ground.heightAt(110.5, -20.25)).toBeCloseTo(2.665, 3);
  });

  it('knows how far it reaches', () => {
    expect(ground.covers(350, 50)).toBe(true);
    expect(ground.covers(360, 50)).toBe(false);
  });

  it('puts the camera on top of buildings and tanks', () => {
    expect(roofAt(ground, 110, 55)).toBe(9);
    expect(roofAt(ground, 50, 0)).toBe(15);
    expect(roofAt(ground, 110, 70)).toBeCloseTo(ground.heightAt(110, 70), 6);
  });
});

describe('the horizon', () => {
  it('sinks behind the curve of the Earth', () => {
    // Somebody standing on a beach sees about 5 km of water
    const eye = 1.7;
    const seen = [...Array(9000).keys()].map(k => k + 1).reduce((best, d) => ((-eye - curvatureDrop(d)) / d > (-eye - curvatureDrop(best)) / best ? d : best), 1);
    expect(seen).toBeGreaterThan(4600);
    expect(seen).toBeLessThan(5300);
  });
});

describe('the baked surroundings', () => {
  const folder = 'public/data/sites';
  const places = readdirSync(folder).filter(file => file.endsWith('.json') && existsSync(`${folder}/${file.replace('.json', '.heights')}`))
    .map(file => JSON.parse(readFileSync(`${folder}/${file}`, 'utf8')));
  const numbers = (file: string) => gunzipSync(readFileSync(file)).byteLength / 2;

  it('has land out to the horizon for every place', () => {
    for (const { id } of places) {
      expect(numbers(`${folder}/horizon/${id}.heights`), id).toBe(HORIZON_SIDE ** 2);
      expect(existsSync(`public/textures/sites/horizon/${id}.webp`), id).toBe(true);
    }
  });

  it('comes with all its files, and with things and trees of believable size', () => {
    const sites = places.flatMap(({ closeups = [] }) => closeups as string[]);
    expect(sites.length).toBeGreaterThan(25);
    for (const id of sites) {
      expect(numbers(`${folder}/close/${id}.heights`), id).toBe(CLOSE_SIDE ** 2);
      for (const part of ['', '-kinds', '-shade']) expect(existsSync(`public/textures/sites/close/${id}${part}.webp`), id + part).toBe(true);
      const { things, trees, scan, mapped, rails, fences }: CloseNotes = JSON.parse(readFileSync(`${folder}/close/${id}.json`, 'utf8'));
      if (scan) expect(Number(scan.year), id).toBeGreaterThan(2010);
      // Nothing stands there without saying who found it
      else if (!mapped) expect([things, trees, rails, fences], id).toEqual([[], [], undefined, undefined]);
      for (const { top, ground } of things) expect(top - ground, id).toBeGreaterThan(1);
      for (const [, , height, radius] of trees) {
        expect(height, id).toBeLessThan(60);
        expect(radius, id).toBeGreaterThan(0.5);
      }
    }
  });
});
