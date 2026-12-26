/**
 * rocket-shapes.ts
 *
 * How each rocket is put together, from the ground up, in metres. Total height,
 * diameters and stage lengths are the published ones in
 * scripts/sites/facts/rockets.json (tests/sites.test.ts compares them). Where no
 * stage length is published, the joint is placed from photographs; those rockets
 * carry `jointsFromPhotos`. Rockets without a published height are left out.
 */

export type RocketPaint =
  | 'white' | 'soot' | 'black' | 'grey' | 'pale' | 'steel' | 'foam' | 'ochre' | 'orange' | 'red' | 'brick' | 'blue' | 'navy'
  | 'green' | 'bronze' | 'silver' | 'yellow' | 'sky';

/** Length, diameter, paint, and the diameter at its top if it narrows or widens. 'rest' takes what is left. */
export type Section = readonly [length: number | 'rest', diameter: number, paint: RocketPaint, topDiameter?: number];

export interface Boosters {
  count: number;
  length: number;
  diameter: number;
  paint: RocketPaint;
  tip: 'cone' | 'slanted' | 'soyuz';
  tipPaint?: RocketPaint;
  /** Height of its lower end above the ground. */
  base?: number;
  /** Direction of the first one, degrees. */
  start?: number;
  /** Coloured bands: height above its lower end, width, paint. */
  bands?: readonly Band[];
}
export type Band = readonly [height: number, width: number, paint: RocketPaint];
export type Flag = 'us' | 'cn' | 'in' | 'jp' | 'ru' | 'kr' | 'il' | 'ir';

export interface RocketShape {
  height: number;
  /** Visible length of the engine nozzles under the lowest section. */
  nozzle: number;
  engines: number;
  sections: readonly Section[];
  nose: { length: number; diameter: number; paint: RocketPaint; kind?: 'fairing' | 'pointed' | 'orion' | 'crew' | 'apollo' };
  boosters?: Boosters;
  bands?: readonly Band[];
  /** Bands that cover every other quarter; `true` starts with the other one. */
  quarters?: readonly (readonly [...Band, isShifted: boolean])[];
  lettering?: { text: string; base: number; size: number; paint: RocketPaint };
  flag?: { country: Flag; height: number };
  gridFins?: { count: number; height: number; size: number };
  legs?: { count: number; length: number; paint: RocketPaint };
  fins?: { count: number; size: number; paint: RocketPaint };
  /** Heat tiles and flaps of a ship that lands. */
  ship?: { base: number };
  jointsFromPhotos?: true;
}

/** Long March 2, 3 and 4 share one first stage design. */
const longMarchBands = (joints: readonly number[]): Band[] => joints.map(height => [height, 0.5, 'navy'] as const);

export const ROCKET_SHAPES: Record<string, RocketShape> = {
  // ─── United States and New Zealand ───
  'falcon-9': {
    height: 70, nozzle: 1.1, engines: 9,
    sections: [[1.6, 3.66, 'black'], [38.5, 3.66, 'white'], [6.6, 3.66, 'black'], ['rest', 3.66, 'white']],
    nose: { length: 13.2, diameter: 5.2, paint: 'white' },
    lettering: { text: 'SPACEX', base: 17, size: 2.5, paint: 'navy' }, flag: { country: 'us', height: 36 },
    gridFins: { count: 4, height: 45.2, size: 1.6 }, legs: { count: 4, length: 10.5, paint: 'black' }, jointsFromPhotos: true,
  },
  'falcon-heavy': {
    height: 70, nozzle: 1.1, engines: 9,
    sections: [[1.6, 3.66, 'black'], [38.5, 3.66, 'white'], [6.6, 3.66, 'black'], ['rest', 3.66, 'white']],
    nose: { length: 13.2, diameter: 5.2, paint: 'white' },
    boosters: { count: 2, length: 44.6, diameter: 3.66, paint: 'white', tip: 'cone', base: 1.1, bands: [[0, 1.6, 'black']] },
    gridFins: { count: 4, height: 45.2, size: 1.6 }, legs: { count: 4, length: 10.5, paint: 'black' }, jointsFromPhotos: true,
  },
  'sls-block-1': {
    height: 98.3, nozzle: 3, engines: 4,
    sections: [[6.9, 8.4, 'foam'], [54.7, 8.4, 'foam'], [8.4, 8.4, 'pale', 5.0], [3.2, 5.1, 'white'], [1.5, 5.1, 'white', 5.5]],
    nose: { length: 20.6, diameter: 5.5, paint: 'white', kind: 'orion' },
    boosters: { count: 2, length: 54, diameter: 3.7, paint: 'white', tip: 'cone', base: 0, bands: [[12.4, 0.9, 'black'], [25.2, 0.9, 'black'], [38.2, 0.9, 'black']] },
  },
  'atlas-v': {
    height: 59.7, nozzle: 2.6, engines: 2,
    sections: [[2.4, 3.81, 'white'], [30.1, 3.81, 'bronze'], [3.9, 3.83, 'white', 5.4]],
    nose: { length: 20.7, diameter: 5.4, paint: 'white' },
    boosters: { count: 5, length: 20.1, diameter: 1.58, paint: 'white', tip: 'slanted', base: 1.4 },
  },
  vulcan: {
    height: 61.6, nozzle: 1.1, engines: 2,
    sections: [[33.3, 5.4, 'pale'], [11.7, 5.4, 'white']],
    nose: { length: 15.5, diameter: 5.4, paint: 'white' },
    boosters: { count: 2, length: 21.98, diameter: 1.62, paint: 'white', tip: 'slanted', base: 0.4 },
    bands: [[3, 14, 'red']],
  },
  electron: {
    height: 18, nozzle: 0.5, engines: 9,
    sections: [[11.6, 1.2, 'white'], [1, 1.2, 'black'], ['rest', 1.2, 'black']],
    nose: { length: 2.5, diameter: 1.2, paint: 'black' }, jointsFromPhotos: true,
  },
  'firefly-alpha': {
    height: 29.48, nozzle: 0.8, engines: 4,
    sections: [[3, 1.82, 'black'], [14.5, 1.82, 'pale'], ['rest', 1.82, 'black']],
    nose: { length: 5, diameter: 2.2, paint: 'pale' }, jointsFromPhotos: true,
  },
  'starship-v3': {
    height: 124.4, nozzle: 1.6, engines: 33,
    sections: [[66.9, 9, 'steel'], [3.8, 9, 'black'], [35.6, 9, 'steel']],
    nose: { length: 16.5, diameter: 9, paint: 'steel', kind: 'pointed' },
    gridFins: { count: 3, height: 64.5, size: 4.6 }, ship: { base: 72.3 }, jointsFromPhotos: true,
  },
  'new-glenn': {
    height: 98, nozzle: 1.8, engines: 7,
    sections: [[4.8, 7, 'white'], [1.6, 7, 'sky'], [44.5, 7, 'white'], [4.8, 7, 'navy'], ['rest', 7, 'white']],
    nose: { length: 21.9, diameter: 7, paint: 'white' },
    lettering: { text: 'BLUE ORIGIN', base: 13, size: 2.6, paint: 'navy' }, flag: { country: 'us', height: 60 },
    fins: { count: 2, size: 4.6, paint: 'white' }, jointsFromPhotos: true,
  },
  'minotaur-iv': {
    height: 23.88, nozzle: 0.5, engines: 1,
    sections: [[8.4, 2.34, 'white'], [5.4, 2.34, 'white'], ['rest', 2.34, 'white']],
    nose: { length: 6.2, diameter: 2.34, paint: 'white' }, flag: { country: 'us', height: 13 }, jointsFromPhotos: true,
  },

  // ─── Russia ───
  'soyuz-2': {
    height: 46.3, nozzle: 0.6, engines: 4,
    sections: [[14.8, 2.15, 'grey', 2.15], [5, 2.15, 'grey', 2.95], [6.7, 2.95, 'grey', 2.6], [1.1, 2.4, 'black'], [5.1, 2.66, 'orange'], [1.567, 2.66, 'white', 4.11]],
    nose: { length: 11.433, diameter: 4.11, paint: 'white' },
    boosters: { count: 4, length: 19.6, diameter: 2.68, paint: 'grey', tip: 'soyuz', base: 0.6, start: 45 },
    jointsFromPhotos: true,
  },
  'soyuz-5': {
    height: 65.26, nozzle: 1.6, engines: 1,
    sections: [[35.5, 4.1, 'white'], [2.4, 4.1, 'black'], ['rest', 4.1, 'white']],
    nose: { length: 14, diameter: 4.1, paint: 'white' }, flag: { country: 'ru', height: 55 }, jointsFromPhotos: true,
  },
  'angara-1-2': {
    height: 42.2, nozzle: 1.2, engines: 1,
    sections: [[24.4, 2.9, 'white'], [1.4, 2.9, 'grey'], ['rest', 2.9, 'white']],
    nose: { length: 8.6, diameter: 2.9, paint: 'white', kind: 'pointed' }, jointsFromPhotos: true,
  },
  'angara-a5': {
    height: 55.4, nozzle: 1.2, engines: 1,
    sections: [[24.4, 2.9, 'white'], [2, 2.9, 'grey', 3.6], [7, 3.6, 'white'], [2.4, 3.6, 'white', 4.35]],
    nose: { length: 18.4, diameter: 4.35, paint: 'white' },
    boosters: { count: 4, length: 25.6, diameter: 2.9, paint: 'white', tip: 'slanted', base: 1.2 }, jointsFromPhotos: true,
  },
  'proton-m': {
    height: 58.2, nozzle: 1, engines: 0,
    sections: [[20.18, 4.1, 'silver'], [14.85, 4.1, 'white'], [4.11, 4.1, 'white'], [2.654, 4.35, 'pale']],
    nose: { length: 15.406, diameter: 4.35, paint: 'white' },
    boosters: { count: 6, length: 19.6, diameter: 1.65, paint: 'silver', tip: 'cone', base: 1 },
    bands: [[21.2, 1.3, 'grey']],
  },

  // ─── Europe ───
  'ariane-6': {
    height: 62, nozzle: 2, engines: 1,
    sections: [[29.5, 5.4, 'pale'], [1.4, 5.4, 'grey'], ['rest', 5.4, 'white']],
    nose: { length: 20, diameter: 5.4, paint: 'white', kind: 'pointed' },
    boosters: { count: 4, length: 21, diameter: 3.4, paint: 'white', tip: 'slanted', base: 1, start: 45 }, jointsFromPhotos: true,
  },
  'vega-c': {
    height: 34.8, nozzle: 0.8, engines: 1,
    sections: [[12.6, 3.4, 'white'], [1.4, 3.4, 'grey', 2.4], [6.4, 2.4, 'white'], [2.5, 2.18, 'white'], [1.726, 2.18, 'grey', 3.317]],
    nose: { length: 9.374, diameter: 3.317, paint: 'white' }, jointsFromPhotos: true,
  },
  spectrum: {
    height: 28, nozzle: 0.5, engines: 9,
    sections: [[2, 2, 'white'], [14.5, 2, 'black'], [1.6, 2, 'white'], ['rest', 2, 'black']],
    nose: { length: 5, diameter: 2, paint: 'pale' }, jointsFromPhotos: true,
  },

  // ─── India ───
  lvm3: {
    height: 43.5, nozzle: 1.6, engines: 2,
    sections: [[19.8, 4, 'pale'], [11.4, 4, 'black']],
    nose: { length: 10.7, diameter: 5, paint: 'pale' },
    boosters: { count: 2, length: 26.22, diameter: 3.2, paint: 'white', tip: 'slanted', base: 0 },
    lettering: { text: 'INDIA', base: 8, size: 1.8, paint: 'navy' }, jointsFromPhotos: true,
  },
  'gslv-mk2': {
    height: 51.7, nozzle: 1, engines: 1,
    sections: [[19.176, 2.8, 'white'], [1.2, 2.8, 'black'], [10.758, 2.8, 'white'], [9.894, 2.8, 'black']],
    nose: { length: 9.672, diameter: 4, paint: 'white' },
    boosters: { count: 4, length: 19.682, diameter: 2.1, paint: 'white', tip: 'cone', base: 0.6, start: 45 },
  },
  pslv: {
    height: 44.5, nozzle: 0.9, engines: 1,
    sections: [[19.1, 2.8, 'white'], [1.3, 2.8, 'white'], [11.5, 2.8, 'brick'], [3.4, 2.8, 'white']],
    nose: { length: 8.3, diameter: 3.2, paint: 'white' },
    boosters: { count: 6, length: 12, diameter: 1, paint: 'white', tip: 'cone', base: 0.6 },
    lettering: { text: 'INDIA', base: 6, size: 1.5, paint: 'black' }, flag: { country: 'in', height: 38 },
  },
  sslv: {
    height: 34, nozzle: 0.8, engines: 1,
    sections: [[21.7, 2, 'white'], [3.2, 2, 'white'], [2.8, 2, 'white']],
    nose: { length: 5.5, diameter: 2, paint: 'white' },
    bands: [[21.9, 0.6, 'brick'], [25.2, 0.6, 'brick'], [28.4, 0.8, 'sky']],
  },
  'vikram-1': {
    height: 24, nozzle: 0.6, engines: 1,
    sections: [[10, 1.7, 'navy'], [1.1, 1.7, 'orange'], [1, 1.7, 'yellow', 1.5], ['rest', 1.5, 'white']],
    nose: { length: 4, diameter: 1.7, paint: 'white' }, flag: { country: 'in', height: 17.5 }, jointsFromPhotos: true,
  },

  // ─── Japan and Korea ───
  h3: {
    height: 57, nozzle: 2.4, engines: 2,
    sections: [[4, 5.2, 'white'], [29, 5.2, 'ochre'], ['rest', 5.2, 'ochre']],
    nose: { length: 10.4, diameter: 5.2, paint: 'white' },
    boosters: { count: 2, length: 15, diameter: 2.5, paint: 'white', tip: 'cone', base: 1 },
    lettering: { text: 'JAPAN', base: 21, size: 2.2, paint: 'black' }, jointsFromPhotos: true,
  },
  epsilon: {
    height: 26, nozzle: 0.7, engines: 1,
    sections: [[10.6, 2.5, 'white'], [5, 2.5, 'white'], ['rest', 2.5, 'white']],
    nose: { length: 8.4, diameter: 2.5, paint: 'white', kind: 'pointed' }, bands: [[11.6, 0.4, 'red']], jointsFromPhotos: true,
  },
  kairos: {
    height: 18, nozzle: 0.4, engines: 1,
    sections: [[8.4, 1.35, 'white'], [2.6, 1.35, 'white'], ['rest', 1.35, 'white']],
    nose: { length: 4.2, diameter: 1.5, paint: 'pale' },
    lettering: { text: 'SPACE ONE', base: 2, size: 0.6, paint: 'navy' }, jointsFromPhotos: true,
  },
  nuri: {
    height: 47.2, nozzle: 1.2, engines: 4,
    sections: [[20.4, 3.5, 'white'], [2.2, 3.5, 'white', 2.6], [11.9, 2.6, 'white'], [3.5, 2.6, 'white']],
    nose: { length: 8, diameter: 2.6, paint: 'white', kind: 'pointed' },
    lettering: { text: 'KSLV-II', base: 6, size: 1.6, paint: 'black' }, flag: { country: 'kr', height: 35.4 }, jointsFromPhotos: true,
  },

  // ─── China ───
  'long-march-2c': {
    height: 42, nozzle: 1, engines: 4,
    sections: [[24.72, 3.35, 'white'], [7.757, 3.35, 'white']],
    nose: { length: 8.523, diameter: 3.35, paint: 'white' },
    bands: longMarchBands([24.9, 32.8]), flag: { country: 'cn', height: 35 }, fins: { count: 4, size: 1.8, paint: 'white' },
  },
  'long-march-2d': {
    height: 41.056, nozzle: 1, engines: 4,
    sections: [[26.91, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 6.983, diameter: 3.35, paint: 'white' },
    bands: longMarchBands([27.2, 33.4]), flag: { country: 'cn', height: 35 }, fins: { count: 4, size: 1.8, paint: 'white' },
  },
  'long-march-2f': {
    height: 58.34, nozzle: 1, engines: 4,
    sections: [[22.7, 3.35, 'white'], [15.52, 3.35, 'white']],
    nose: { length: 19.12, diameter: 3.8, paint: 'white', kind: 'crew' },
    boosters: { count: 4, length: 15.33, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.6, start: 45, bands: longMarchBands([12.4]) },
    bands: longMarchBands([23.4, 38.6]), flag: { country: 'cn', height: 41.5 },
  },
  'long-march-3b-e': {
    height: 56.326, nozzle: 1, engines: 4,
    sections: [[23.76, 3.35, 'white'], [9.943, 3.35, 'white'], [12.063, 3, 'white']],
    nose: { length: 9.56, diameter: 4.2, paint: 'white' },
    boosters: { count: 4, length: 16.1, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.6, start: 45, bands: longMarchBands([13]) },
    bands: longMarchBands([24.4, 34.4]), lettering: { text: 'CZ-3B', base: 26.4, size: 1.3, paint: 'navy' }, flag: { country: 'cn', height: 48.6 },
  },
  'long-march-4b': {
    height: 44.1, nozzle: 1, engines: 4,
    sections: [[26.91, 3.35, 'white'], ['rest', 2.9, 'white']],
    nose: { length: 8.5, diameter: 3.35, paint: 'white' },
    bands: longMarchBands([27.2, 34]), flag: { country: 'cn', height: 37 }, fins: { count: 4, size: 1.8, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-4c': {
    height: 45.8, nozzle: 1, engines: 4,
    sections: [[26.91, 3.35, 'white'], ['rest', 2.9, 'white']],
    nose: { length: 10, diameter: 3.8, paint: 'white' },
    bands: longMarchBands([27.2, 34]), flag: { country: 'cn', height: 38 }, fins: { count: 4, size: 1.8, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-5': {
    height: 57, nozzle: 1.6, engines: 2,
    sections: [[31.56, 5, 'white'], [11.54, 5, 'white']],
    nose: { length: 12.3, diameter: 5.2, paint: 'white', kind: 'pointed' },
    boosters: { count: 4, length: 27.6, diameter: 3.35, paint: 'white', tip: 'slanted', base: 1, start: 45 },
    bands: longMarchBands([33.2]), flag: { country: 'cn', height: 47 },
  },
  'long-march-6': {
    height: 29, nozzle: 0.8, engines: 1,
    sections: [[14.6, 3.35, 'white'], [1.6, 3.35, 'white', 2.25], ['rest', 2.25, 'white']],
    nose: { length: 5.7, diameter: 2.6, paint: 'white' },
    bands: longMarchBands([14.4, 22]), flag: { country: 'cn', height: 24.6 }, jointsFromPhotos: true,
  },
  'long-march-6a': {
    height: 50, nozzle: 1.2, engines: 2,
    sections: [[29.3, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 11, diameter: 4.2, paint: 'white' },
    boosters: { count: 4, length: 15.1, diameter: 2, paint: 'white', tip: 'cone', base: 0.7, start: 45 },
    bands: longMarchBands([30.4, 38.4]), flag: { country: 'cn', height: 41.4 }, jointsFromPhotos: true,
  },
  'long-march-6c': {
    height: 43, nozzle: 1.2, engines: 2,
    sections: [[0.7, 3.35, 'navy'], [24, 3.35, 'white'], ['rest', 2.9, 'white']],
    nose: { length: 9, diameter: 3.8, paint: 'white' }, flag: { country: 'cn', height: 36 },
    lettering: { text: 'CZ-6C', base: 27, size: 1.1, paint: 'navy' }, jointsFromPhotos: true,
  },
  'long-march-7': {
    height: 53.1, nozzle: 1.2, engines: 2,
    sections: [[26, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 12.7, diameter: 4.2, paint: 'white' },
    boosters: { count: 4, length: 27, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.7, start: 45, bands: longMarchBands([23.4]) },
    bands: longMarchBands([27.4, 39.6]), lettering: { text: 'CZ-7', base: 31, size: 1.4, paint: 'navy' }, flag: { country: 'cn', height: 43.5 }, jointsFromPhotos: true,
  },
  'long-march-7a': {
    height: 60.13, nozzle: 1.2, engines: 2,
    sections: [[26, 3.35, 'white'], [11.4, 3.35, 'white'], ['rest', 3, 'white']],
    nose: { length: 9.6, diameter: 4.2, paint: 'white' },
    boosters: { count: 4, length: 27, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.7, start: 45, bands: longMarchBands([23.4]) },
    bands: longMarchBands([27.4, 38.8]), lettering: { text: 'CZ-7A', base: 30, size: 1.4, paint: 'navy' }, flag: { country: 'cn', height: 52.8 }, jointsFromPhotos: true,
  },
  'long-march-8': {
    height: 50.34, nozzle: 1.2, engines: 2,
    sections: [[23.883, 3.35, 'white'], [12.375, 3, 'white']],
    nose: { length: 12.882, diameter: 4.2, paint: 'white' },
    boosters: { count: 2, length: 26.903, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.7 },
    bands: longMarchBands([25.2]), lettering: { text: 'CZ-8', base: 12, size: 1.5, paint: 'navy' }, flag: { country: 'cn', height: 40.6 },
  },
  'long-march-8a': {
    height: 50.5, nozzle: 1.2, engines: 2,
    sections: [[23.883, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 13.5, diameter: 5.2, paint: 'white' },
    boosters: { count: 2, length: 26.903, diameter: 2.25, paint: 'white', tip: 'cone', base: 0.7 },
    bands: longMarchBands([25.2]), lettering: { text: 'CZ-8A', base: 11, size: 1.5, paint: 'navy' }, flag: { country: 'cn', height: 40.4 }, jointsFromPhotos: true,
  },
  'long-march-12': {
    height: 62, nozzle: 1.2, engines: 4,
    sections: [[1, 3.8, 'navy'], [38, 3.8, 'white'], [1.6, 3.8, 'black'], ['rest', 3.8, 'white']],
    nose: { length: 11, diameter: 4.2, paint: 'white' }, flag: { country: 'cn', height: 53.6 }, jointsFromPhotos: true,
  },
  'long-march-12a': {
    height: 69, nozzle: 1.2, engines: 9,
    sections: [[42, 3.8, 'white'], [4, 3.8, 'black'], ['rest', 3.8, 'white']],
    nose: { length: 12, diameter: 4.2, paint: 'white' }, flag: { country: 'cn', height: 60 },
    gridFins: { count: 4, height: 45, size: 1.6 }, legs: { count: 4, length: 9.6, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-12b': {
    height: 72, nozzle: 1.2, engines: 9,
    sections: [[43, 4.37, 'white'], [3, 4.37, 'grey'], ['rest', 4.37, 'white']],
    nose: { length: 12, diameter: 4.37, paint: 'white' }, flag: { country: 'cn', height: 63 },
    gridFins: { count: 4, height: 44.4, size: 1.8 }, legs: { count: 4, length: 10, paint: 'white' }, jointsFromPhotos: true,
  },
  'kinetica-1': {
    height: 30, nozzle: 0.6, engines: 1,
    sections: [[11.6, 2.65, 'white'], [6.2, 2.65, 'white'], ['rest', 2.65, 'white']],
    nose: { length: 6.4, diameter: 2.65, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 24.6 }, jointsFromPhotos: true,
  },
  'kinetica-2': {
    height: 53, nozzle: 1, engines: 3,
    sections: [[27, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 12, diameter: 4.2, paint: 'white' },
    boosters: { count: 2, length: 29, diameter: 3.35, paint: 'white', tip: 'cone', base: 1 }, jointsFromPhotos: true,
  },
  'zhuque-2e': {
    height: 55, nozzle: 1.1, engines: 4,
    sections: [[33, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 10, diameter: 3.35, paint: 'white' }, flag: { country: 'cn', height: 46.6 }, bands: [[33.6, 0.5, 'grey']], jointsFromPhotos: true,
  },
  'zhuque-3': {
    height: 66.1, nozzle: 1.2, engines: 9,
    sections: [[41, 4.5, 'steel'], [2.6, 4.5, 'white'], ['rest', 4.5, 'steel']],
    nose: { length: 12, diameter: 4.5, paint: 'white' }, lettering: { text: 'LANDSPACE', base: 14, size: 1.9, paint: 'black' },
    flag: { country: 'cn', height: 56.4 }, gridFins: { count: 4, height: 41, size: 1.9 }, legs: { count: 4, length: 10, paint: 'steel' }, jointsFromPhotos: true,
  },
  'tianlong-3': {
    height: 72, nozzle: 1.2, engines: 9,
    sections: [[44, 3.8, 'white'], [2, 3.8, 'grey'], ['rest', 3.8, 'white']],
    nose: { length: 12, diameter: 3.8, paint: 'white' }, flag: { country: 'cn', height: 62.6 }, jointsFromPhotos: true,
  },
  'pallas-1': {
    height: 52, nozzle: 1, engines: 7,
    sections: [[31, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 11, diameter: 4.2, paint: 'white' }, flag: { country: 'cn', height: 43 }, bands: [[31.4, 0.35, 'red'], [40, 0.35, 'red']], jointsFromPhotos: true,
  },
  'long-march-11': {
    height: 20.8, nozzle: 0.5, engines: 1,
    sections: [[9.4, 2, 'white'], [3.2, 2, 'white'], ['rest', 2, 'white']],
    nose: { length: 4.6, diameter: 2, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 17 },
    bands: [[9.8, 0.25, 'black'], [13, 0.25, 'black']], jointsFromPhotos: true,
  },
  'kuaizhou-1a': {
    height: 19.4, nozzle: 0.4, engines: 1,
    sections: [[8.6, 1.4, 'white'], [2, 1.4, 'grey'], ['rest', 1.4, 'white']],
    nose: { length: 4.2, diameter: 1.4, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 16 }, fins: { count: 4, size: 0.9, paint: 'white' }, jointsFromPhotos: true,
  },
  'hyperbola-1': {
    height: 24, nozzle: 0.4, engines: 1,
    sections: [[10, 1.4, 'white'], [4.4, 1.4, 'white'], ['rest', 1.4, 'white']],
    nose: { length: 4.6, diameter: 1.65, paint: 'white' }, flag: { country: 'cn', height: 20 },
    bands: [[2, 0.7, 'red'], [2.7, 0.5, 'bronze']], fins: { count: 4, size: 0.9, paint: 'black' }, jointsFromPhotos: true,
  },

  // ─── History ───
  'saturn-v': {
    height: 110.6, nozzle: 3.6, engines: 5,
    sections: [[38.5, 10.1, 'white'], [24.8, 10.1, 'white'], [5.6, 10.1, 'white', 6.6], [12.3, 6.6, 'white'], [0.9, 6.6, 'black'], [8.5, 6.6, 'white', 3.9]],
    nose: { length: 16.4, diameter: 3.9, paint: 'white', kind: 'apollo' },
    bands: [[42.1, 0.9, 'black'], [78.6, 1.9, 'black']],
    quarters: [[3.6, 9.4, 'black', false], [19.4, 6.8, 'black', true], [43, 5.4, 'black', false], [64, 2.9, 'black', true]],
    lettering: { text: 'USA', base: 28, size: 3.2, paint: 'red' }, fins: { count: 4, size: 2.8, paint: 'silver' }, jointsFromPhotos: true,
  },

  // ─── Others ───
  'shavit-2': {
    height: 26.4, nozzle: 0.4, engines: 1,
    sections: [[10.4, 1.35, 'white'], [8.6, 1.35, 'white'], [0.6, 1.35, 'black'], ['rest', 1.35, 'white']],
    nose: { length: 3, diameter: 1.35, paint: 'white', kind: 'pointed' }, flag: { country: 'il', height: 16 }, jointsFromPhotos: true,
  },
  simorgh: {
    height: 25.9, nozzle: 0.5, engines: 4,
    sections: [[0.8, 2.4, 'red'], [15, 2.4, 'white'], [1.5, 2.4, 'white', 1.5], ['rest', 1.5, 'white']],
    nose: { length: 3.4, diameter: 1.6, paint: 'white', kind: 'pointed' }, bands: [[7, 2.4, 'blue']],
    fins: { count: 4, size: 0.8, paint: 'red' }, jointsFromPhotos: true,
  },
  qased: {
    height: 18.6, nozzle: 0.4, engines: 1,
    sections: [[10, 1.25, 'white'], [0.8, 1.25, 'white', 1], ['rest', 1, 'white']],
    nose: { length: 2.2, diameter: 1, paint: 'white' }, fins: { count: 4, size: 0.9, paint: 'white' }, jointsFromPhotos: true,
  },
  'hanbit-nano': {
    height: 21.8, nozzle: 0.4, engines: 1,
    sections: [[12, 1.4, 'white'], [0.5, 1.4, 'black'], ['rest', 1.4, 'white']],
    nose: { length: 4, diameter: 1.4, paint: 'white', kind: 'pointed' }, flag: { country: 'kr', height: 15 },
    lettering: { text: 'INNOSPACE', base: 2.4, size: 0.8, paint: 'navy' }, jointsFromPhotos: true,
  },
};

/** Put together from NASA's model of the orbiter and a tank and boosters of the published sizes (rocket.ts). */
export const SHUTTLE = {
  height: 56.1, orbiterFile: 'shuttle-orbiter',
  tank: { length: 46.9, diameter: 8.4 }, booster: { length: 45.4, diameter: 3.71 },
};

export const hasRocketModel = (id: string): boolean => id in ROCKET_SHAPES || id === 'space-shuttle';
export const rocketHeight = (id: string): number => ROCKET_SHAPES[id]?.height ?? SHUTTLE.height;
