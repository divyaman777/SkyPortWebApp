/**
 * rocket-shapes.ts
 *
 * How each rocket is put together, from the ground up, in metres. Total height,
 * diameters and stage lengths are the published ones in
 * scripts/sites/facts/rockets.json (tests/sites.test.ts compares them). Where no
 * stage length is published, the joint is placed from photographs; those rockets
 * carry `jointsFromPhotos`. Rockets without a published height are left out.
 *
 * Headings are degrees around the rocket: 0 is south, 90 east.
 */

import type { EngineGroup, EngineName } from './rocket-engines';

export type RocketPaint =
  | 'white' | 'black' | 'grey' | 'pale' | 'carbon' | 'steel' | 'foam' | 'ochre' | 'cork' | 'orange' | 'red' | 'brick' | 'blue' | 'navy'
  | 'green' | 'bronze' | 'silver' | 'yellow' | 'sky';

/** What the wall looks like: sheet on frames with rows of rivets, upright ribs, or an open lattice of tubes. */
export type Wall = 'riveted' | 'ribbed' | 'truss';

/** Length, diameter, paint, the diameter at its top if it narrows or widens, and its wall if it is not a smooth tank. 'rest' takes what is left. */
export type Section = readonly [length: number | 'rest', diameter: number, paint: RocketPaint, topDiameter?: number, wall?: Wall];

export interface Boosters {
  count: number;
  length: number;
  diameter: number;
  paint: RocketPaint;
  /** 'slanted' and 'leaning' noses point at the core: a rounded one and a slender cone. */
  tip: 'cone' | 'ogive' | 'slanted' | 'leaning';
  /** Length of the nose cone; twice the diameter if left out. */
  tipLength?: number;
  tipPaint?: RocketPaint;
  engines: readonly EngineGroup[];
  /** Visible length of the nozzles. */
  nozzle: number;
  /** Diameter at the bottom, where a skirt flares out. */
  skirt?: number;
  /** Height of its lower end above the ground. */
  base?: number;
  /** Heading of the first one. */
  start?: number;
  /** Coloured bands: height above its lower end, width, paint. */
  bands?: readonly Band[];
  /** Joints between the segments of a solid motor: heights above its lower end. */
  joints?: readonly number[];
  /** Space between it and the core; without any it is part of the stage and needs no struts. */
  gap?: number;
  /** A fin on its outer side. */
  fin?: Fin;
  /** Heights above its lower end; headings count from its outer side. */
  strips?: readonly Strip[];
  lettering?: readonly Lettering[];
}
/** Length at the body, at the tip, how far it stands out, and how much lower its front ends at the tip. */
export interface Fin { root: number; tip: number; span: number; sweep: number }
/** A row of coloured marks up the side, for the tracking cameras. */
export interface Strip { heading: number; from: number; to: number; width: number; paint: RocketPaint; pattern: 'checks' | 'dashes' }
export type EmblemName = 'casc' | 'long-march' | 'ula' | 'esa' | 'vulcan-flame' | 'nasa';
export interface Emblem { name: EmblemName; base: number; width: number; height: number; headings?: readonly number[] }
export type Band = readonly [height: number, width: number, paint: RocketPaint];
export type Flag = 'us' | 'cn' | 'in' | 'jp' | 'ru' | 'kr' | 'il' | 'ir' | 'eu' | 'kz' | 'br';

export interface Duct {
  heading: number;
  from: number;
  to: number;
  width: number;
  /** How far it stands out. */
  depth: number;
  paint?: RocketPaint;
  /** A pipe instead of a covered duct; `width` is its diameter. */
  isPipe?: true;
}

export interface Lettering {
  text: string;
  base: number;
  /** Height of a letter, or of the line if the text is turned. */
  size: number;
  paint: RocketPaint;
  /** From one stacked letter to the next. */
  pitch?: number;
  /** Letters one below the other (default), side by side around the body, or lying on their side. */
  run?: 'stacked' | 'across' | 'turned';
  headings?: readonly number[];
}

/** Rockets with hardware of their own, built by a file of the same name in components/sites/models/rocket. */
export type RocketDesign = 'falcon' | 'starship' | 'soyuz' | 'new-glenn' | 'saturn' | 'sls';

export interface RocketShape {
  height: number;
  /** Visible length of the engine nozzles under the lowest section. */
  nozzle: number;
  engines: readonly EngineGroup[];
  sections: readonly Section[];
  nose: {
    length: number; diameter: number; paint: RocketPaint;
    kind?: 'ogive' | 'pointed' | 'cone' | 'double-cone' | 'orion' | 'crew' | 'apollo';
    /** Length of the part that narrows. */
    cap?: number;
    /** Radius of its rounded tip. */
    tip?: number;
  };
  boosters?: Boosters;
  bands?: readonly Band[];
  ducts?: readonly Duct[];
  lettering?: readonly Lettering[];
  flag?: { country: Flag; height: number; width?: number; headings?: readonly number[] };
  strips?: readonly Strip[];
  emblems?: readonly Emblem[];
  gridFins?: { count: number; height: number; size: number };
  legs?: { count: number; length: number; paint: RocketPaint };
  fins?: { count: number; size: number; paint: RocketPaint };
  design?: RocketDesign;
  jointsFromPhotos?: true;
}

const ring = (engine: EngineName, count: number, radius: number, start = 0): EngineGroup => ({ engine, count, radius, start });
const single = (engine: EngineName): EngineGroup[] => [{ engine, count: 1 }];
/** One engine in the middle and the others around it. */
const cluster = (engine: EngineName, around: number, radius: number): EngineGroup[] => [{ engine, count: 1 }, ring(engine, around, radius)];
/** The YF-21 of Long March 2, 3 and 4: four YF-20 on one frame. */
const YF_21 = [ring('yf-20', 4, 0.92, 45)];
/** Navy lines half a metre wide or less, which mark the joints of every Long March. */
const navyLines = (width: number, ...heights: readonly number[]): Band[] => heights.map(height => [height, width, 'navy'] as const);
/** "China Aerospace", written down the body. */
const chinaAerospace = (base: number, size: number, pitch: number): Lettering => ({ text: '中国航天', base, size, pitch, paint: 'navy' });
const ink = (text: string, base: number, size: number, more: Partial<Lettering> = {}): Lettering => ({ text, base, size, paint: 'navy', ...more });
const across = { run: 'across' } as const;
const casc = (base: number, size: number): Emblem => ({ name: 'casc', base, width: size, height: size });
const longMarch = (base: number, size: number): Emblem => ({ name: 'long-march', base, width: size, height: size });
const redChecks = (from: number, to: number, width: number, heading: number): Strip => ({ heading, from, to, width, paint: 'red', pattern: 'checks' });
const redDashes = (from: number, to: number): Strip[] => [90, 270].map(heading => ({ heading, from, to, width: 0.3, paint: 'red', pattern: 'dashes' }));

export const ROCKET_SHAPES: Record<string, RocketShape> = {
  // ─── United States and New Zealand ───
  'falcon-9': {
    height: 70, nozzle: 1.1, engines: cluster('merlin-1d', 8, 1.25),
    sections: [[1.6, 3.66, 'black'], [38.5, 3.66, 'white'], [6.6, 3.66, 'carbon'], ['rest', 3.66, 'white']],
    nose: { length: 13.2, diameter: 5.2, paint: 'white', tip: 1.15 }, design: 'falcon', jointsFromPhotos: true,
  },
  'falcon-heavy': {
    height: 70, nozzle: 1.1, engines: cluster('merlin-1d', 8, 1.25),
    sections: [[1.6, 3.66, 'black'], [38.5, 3.66, 'white'], [6.6, 3.66, 'carbon'], ['rest', 3.66, 'white']],
    nose: { length: 13.2, diameter: 5.2, paint: 'white', tip: 1.15 }, design: 'falcon',
    boosters: { count: 2, length: 44.6, diameter: 3.66, paint: 'white', tip: 'ogive', engines: cluster('merlin-1d', 8, 1.25), nozzle: 1.1 }, jointsFromPhotos: true,
  },
  'sls-block-1': {
    height: 98.3, nozzle: 5.4, engines: [],
    sections: [[39.6, 8.4, 'foam'], [6.7, 8.4, 'foam', 8.4, 'ribbed'], [9.2, 8.4, 'foam'], [3.22, 8.4, 'foam', 8.4, 'ribbed'], [8.1, 8.4, 'foam', 5.1], ['rest', 5.1, 'white'], [1.52, 5.1, 'white', 5.4]],
    nose: { length: 21.51, diameter: 5.4, paint: 'white', kind: 'orion' }, design: 'sls',
  },
  'atlas-v': {
    height: 59.7, nozzle: 2.6, engines: single('rd-180'),
    sections: [[2.4, 3.81, 'white', 3.81, 'riveted'], [30.1, 3.81, 'bronze'], [3.9, 3.83, 'white', 5.4]],
    nose: { length: 20.7, diameter: 5.4, paint: 'white', tip: 0.8, cap: 9.6 },
    boosters: { count: 5, length: 20.1, diameter: 1.58, paint: 'white', tip: 'slanted', engines: single('small-solid'), nozzle: 0.7, base: 1.4, start: 20 },
    flag: { country: 'us', height: 44.4, width: 2.6 }, lettering: [ink('ATLAS', 40.8, 0.8, across)],
  },
  vulcan: {
    height: 61.6, nozzle: 1.1, engines: [ring('be-4', 2, 1.22, 90)],
    sections: [[29.6, 5.4, 'pale', 5.4, 'riveted'], [1.3, 5.4, 'grey'], ['rest', 5.4, 'white']],
    nose: { length: 15.5, diameter: 5.4, paint: 'white', tip: 0.75, cap: 9.8 },
    boosters: { count: 2, length: 21.98, diameter: 1.62, paint: 'white', tip: 'cone', tipLength: 3.6, engines: single('small-solid'), nozzle: 0.7, base: 0.4 },
    flag: { country: 'us', height: 33.4, width: 5 },
    emblems: [{ name: 'vulcan-flame', base: 7.3, width: 8.3, height: 22.8, headings: [0] }, { name: 'ula', base: 46.9, width: 5, height: 1.9 }],
  },
  electron: {
    height: 18, nozzle: 0.5, engines: cluster('rutherford', 8, 0.42),
    sections: [[1.3, 1.2, 'carbon'], [0.4, 1.2, 'pale'], [9.2, 1.2, 'carbon'], [1.7, 1.2, 'carbon'], [0.4, 1.2, 'pale'], ['rest', 1.2, 'carbon']],
    nose: { length: 2.5, diameter: 1.2, paint: 'carbon', kind: 'cone', tip: 0.09, cap: 2.1 },
    lettering: [{ text: 'ROCKET LAB', base: 11.9, size: 0.2, paint: 'white', run: 'across' }, { text: 'ELECTRON', base: 5.2, size: 0.42, pitch: 0.56, paint: 'pale' }],
    flag: { country: 'us', height: 3, width: 0.62 }, jointsFromPhotos: true,
  },
  'firefly-alpha': {
    height: 29.48, nozzle: 0.8, engines: [ring('reaver-1', 4, 0.5, 45)],
    sections: [[3, 1.82, 'black'], [14.5, 1.82, 'pale'], ['rest', 1.82, 'black']],
    nose: { length: 5, diameter: 2.2, paint: 'pale' }, jointsFromPhotos: true,
  },
  'starship-v3': {
    height: 124.4, nozzle: 1.6, engines: [ring('raptor-3', 3, 0.85), ring('raptor-3', 10, 2.35), ring('raptor-3', 20, 4.16)],
    sections: [[67.1, 9, 'steel'], [3.6, 9, 'steel', 9, 'truss'], ['rest', 9, 'steel']],
    nose: { length: 16.5, diameter: 9, paint: 'steel', tip: 1.1 }, design: 'starship', jointsFromPhotos: true,
  },
  'new-glenn': {
    height: 98, nozzle: 1.8, engines: cluster('be-4', 6, 2.3),
    sections: [[8, 7, 'cork'], [39.8, 7, 'white'], [8.2, 7, 'black'], ['rest', 7, 'white']],
    nose: { length: 21.9, diameter: 7, paint: 'white', tip: 1, cap: 11.6 }, design: 'new-glenn', jointsFromPhotos: true,
  },
  'minotaur-iv': {
    height: 23.88, nozzle: 0.5, engines: single('medium-solid'),
    sections: [[8.4, 2.34, 'white'], [5.4, 2.34, 'white'], ['rest', 2.34, 'white']],
    nose: { length: 6.2, diameter: 2.34, paint: 'white' }, flag: { country: 'us', height: 13 }, jointsFromPhotos: true,
  },

  // ─── Russia ───
  'soyuz-2': {
    height: 46.3, nozzle: 0.6, engines: [{ engine: 'rd-107a', count: 1 }, ring('rd-107-steering', 4, 0.86, 45)],
    sections: [[2.6, 2.15, 'orange'], [4.2, 2.15, 'silver'], [8, 2.15, 'grey'], [5, 2.15, 'grey', 2.95], [6.67, 2.95, 'grey', 2.6], [1.1, 2.4, 'black', 2.4, 'truss'], [2, 2.66, 'orange'], ['rest', 2.66, 'pale']],
    nose: { length: 11.433, diameter: 4.11, paint: 'white', kind: 'cone', tip: 0.32, cap: 3.1 }, design: 'soyuz', jointsFromPhotos: true,
  },
  'soyuz-5': {
    height: 65.26, nozzle: 1.6, engines: single('rd-171'),
    sections: [[35.5, 4.1, 'white'], [2.4, 4.1, 'black'], ['rest', 4.1, 'white']],
    nose: { length: 14, diameter: 4.1, paint: 'white', kind: 'cone', tip: 0.4, cap: 6 }, flag: { country: 'ru', height: 55 }, jointsFromPhotos: true,
  },
  'angara-1-2': {
    height: 42.2, nozzle: 1.2, engines: single('rd-191'),
    sections: [[24.4, 2.9, 'white'], [1.4, 2.9, 'grey', 2.9, 'ribbed'], ['rest', 2.9, 'white']],
    nose: { length: 8.6, diameter: 2.9, paint: 'white', kind: 'cone', tip: 0.16, cap: 4.4 }, jointsFromPhotos: true,
  },
  'angara-a5': {
    height: 55.4, nozzle: 1.2, engines: single('rd-191'),
    sections: [[24.4, 2.9, 'white'], [2, 2.9, 'grey', 3.6, 'ribbed'], [7, 3.6, 'white'], [2.4, 3.6, 'white', 4.35, 'ribbed']],
    nose: { length: 18.4, diameter: 4.35, paint: 'white', kind: 'cone', tip: 0.16, cap: 6.6 }, flag: { country: 'ru', height: 47.4, width: 1.4 },
    boosters: { count: 4, length: 25.6, diameter: 2.9, paint: 'white', tip: 'leaning', tipLength: 3.4, engines: single('rd-191'), nozzle: 1.2 }, jointsFromPhotos: true,
  },
  'proton-m': {
    height: 58.2, nozzle: 1, engines: [],
    sections: [[18.88, 4.1, 'silver'], [1.3, 4.1, 'silver', 4.1, 'truss'], [14.85, 4.1, 'white'], [4.11, 4.1, 'white', 4.1, 'riveted'], [2.654, 4.35, 'pale']],
    nose: { length: 15.406, diameter: 4.35, paint: 'white', kind: 'cone', tip: 0.35, cap: 6.2 },
    boosters: { count: 6, length: 18.6, diameter: 1.65, paint: 'silver', tip: 'leaning', tipLength: 1.5, engines: single('rd-276'), nozzle: 1.1, gap: 0 },
    lettering: [{ text: 'ПРОТОН-М', base: 25, size: 1.1, paint: 'red', run: 'turned' }], flag: { country: 'ru', height: 36, width: 1.8 },
  },

  // ─── Europe ───
  'ariane-6': {
    height: 62, nozzle: 2, engines: single('vulcain-2.1'),
    sections: [[4.2, 5.4, 'white', 5.4, 'riveted'], [25.3, 5.4, 'pale'], [1.4, 5.4, 'white', 5.4, 'ribbed'], ['rest', 5.4, 'white']],
    nose: { length: 20, diameter: 5.4, paint: 'white', kind: 'pointed', tip: 0.45, cap: 11 },
    // The published 13.5 m are the bare motor; skirt and nose after photographs of Ariane 6 on its pad
    boosters: { count: 4, length: 23.6, diameter: 3.4, paint: 'white', tip: 'leaning', tipLength: 8, engines: single('large-solid'), nozzle: 0.9, base: 0.6, start: 45, joints: [2.2, 14.8] },
    emblems: [{ name: 'esa', base: 47.6, width: 2.3, height: 0.85 }], jointsFromPhotos: true,
  },
  'vega-c': {
    height: 34.8, nozzle: 0.8, engines: single('large-solid'),
    sections: [[12.2, 3.4, 'white'], [2.4, 3.4, 'white', 2.4], [5.8, 2.4, 'white'], [1.7, 2.4, 'white', 1.9], ['rest', 1.9, 'white']],
    nose: { length: 9.374, diameter: 3.317, paint: 'white', tip: 0.35, cap: 4.9 },
    lettering: [ink('VEGA C', 28.6, 0.62, across)], jointsFromPhotos: true,
  },
  spectrum: {
    height: 28, nozzle: 0.5, engines: cluster('aquila', 8, 0.66),
    sections: [[2, 2, 'white'], [14.5, 2, 'black'], [1.6, 2, 'white'], ['rest', 2, 'black']],
    nose: { length: 5, diameter: 2, paint: 'pale' }, jointsFromPhotos: true,
  },

  // ─── India ───
  lvm3: {
    height: 43.5, nozzle: 1.6, engines: [ring('vikas', 2, 0.85, 90)],
    sections: [[19.8, 4, 'pale', 4, 'ribbed'], [10.2, 4, 'white'], [1.2, 4, 'black']],
    nose: { length: 10.7, diameter: 5, paint: 'white', tip: 1.1, cap: 5 },
    boosters: { count: 2, length: 26.22, diameter: 3.2, paint: 'white', tip: 'leaning', tipLength: 4.2, engines: single('s200-nozzle'), nozzle: 1.6, joints: [8.6, 16.9], bands: [[1.7, 1, 'navy']],
      lettering: [{ text: 'ISRO', base: 9.8, size: 0.85, pitch: 1.35, paint: 'black', headings: [-60] }, { text: 'INDIA', base: 9.4, size: 0.85, pitch: 1.35, paint: 'black', headings: [60] }] },
    flag: { country: 'in', height: 36, width: 2 }, jointsFromPhotos: true,
  },
  'gslv-mk2': {
    height: 51.7, nozzle: 1, engines: single('medium-solid'),
    sections: [[19.176, 2.8, 'white'], [1.2, 2.8, 'black', 2.8, 'truss'], [10.758, 2.8, 'white'], [9.894, 2.8, 'black']],
    nose: { length: 9.672, diameter: 4, paint: 'white', cap: 4.6 },
    boosters: { count: 4, length: 19.682, diameter: 2.1, paint: 'white', tip: 'cone', tipLength: 3.8, engines: single('vikas'), nozzle: 0.8, base: 0.6, start: 45,
      fin: { root: 3, tip: 1.7, span: 1.5, sweep: 1.3 }, lettering: [{ text: 'ISRO', base: 8, size: 0.75, pitch: 1.15, paint: 'black' }] },
    lettering: [{ text: 'INDIA', base: 22.6, size: 0.8, pitch: 1.25, paint: 'black' }], flag: { country: 'in', height: 45.4, width: 2 },
  },
  pslv: {
    height: 44.5, nozzle: 0.9, engines: single('medium-solid'),
    sections: [[0.5, 2.8, 'grey'], [2.7, 2.8, 'brick', 2.8, 'riveted'], [15.9, 2.8, 'white'], [5.8, 2.8, 'brick', 2.8, 'ribbed'], [5.4, 2.8, 'white'], [5, 2.8, 'brick', 2.8, 'ribbed']],
    nose: { length: 8.3, diameter: 3.2, paint: 'white', kind: 'cone', tip: 0.55, cap: 2.9 },
    boosters: { count: 6, length: 12, diameter: 1, paint: 'white', tip: 'cone', tipLength: 1.3, tipPaint: 'brick', engines: single('small-solid'), nozzle: 0.5, base: 0.6, joints: [4.2, 8] },
    lettering: [{ text: 'INDIA', base: 12.7, size: 0.85, pitch: 1.15, paint: 'black' }, { text: 'PSLV', base: 27, size: 0.55, pitch: 0.8, paint: 'black' }], flag: { country: 'in', height: 39.8, width: 1.25 },
  },
  sslv: {
    height: 34, nozzle: 0.8, engines: single('medium-solid'),
    sections: [[21.7, 2, 'white'], [3.2, 2, 'white'], [2.8, 2, 'white']],
    nose: { length: 5.5, diameter: 2, paint: 'white' },
    bands: [[21.9, 0.6, 'brick'], [25.2, 0.6, 'brick'], [28.4, 0.8, 'sky']],
  },
  'vikram-1': {
    height: 24, nozzle: 0.6, engines: single('medium-solid'),
    sections: [[10, 1.7, 'navy'], [1.1, 1.7, 'orange'], [1, 1.7, 'yellow', 1.5], ['rest', 1.5, 'white']],
    nose: { length: 4, diameter: 1.7, paint: 'white' }, flag: { country: 'in', height: 17.5 }, jointsFromPhotos: true,
  },

  // ─── Japan and Korea ───
  h3: {
    height: 57, nozzle: 2.4, engines: [ring('le-9', 2, 1.35, 90)],
    sections: [[4, 5.2, 'white', 5.2, 'riveted'], [29, 5.2, 'ochre'], ['rest', 5.2, 'ochre']],
    nose: { length: 10.4, diameter: 5.2, paint: 'white', cap: 7.6, tip: 0.9 },
    boosters: { count: 2, length: 15, diameter: 2.5, paint: 'white', tip: 'cone', tipLength: 3.6, engines: single('large-solid'), nozzle: 0.9, base: 1, joints: [2.4] },
    lettering: [{ text: 'JAPAN', base: 21, size: 2.2, paint: 'black' }], jointsFromPhotos: true,
  },
  epsilon: {
    height: 26, nozzle: 0.7, engines: single('medium-solid'),
    sections: [[10.6, 2.5, 'white'], [5, 2.5, 'white'], ['rest', 2.5, 'white']],
    nose: { length: 8.4, diameter: 2.5, paint: 'white', kind: 'pointed' }, bands: [[11.6, 0.4, 'red']], jointsFromPhotos: true,
  },
  kairos: {
    height: 18, nozzle: 0.4, engines: single('small-solid'),
    sections: [[8.4, 1.35, 'white'], [2.6, 1.35, 'white'], ['rest', 1.35, 'white']],
    nose: { length: 4.2, diameter: 1.5, paint: 'pale' },
    lettering: [{ text: 'SPACE ONE', base: 2, size: 0.6, paint: 'navy' }], jointsFromPhotos: true,
  },
  nuri: {
    height: 47.2, nozzle: 1.2, engines: [ring('kre-075', 4, 0.85, 45)],
    sections: [[1.8, 3.5, 'white', 3.5, 'riveted'], [18.6, 3.5, 'white'], [2.2, 3.5, 'white', 2.6, 'ribbed'], [11.9, 2.6, 'white'], [3.5, 2.6, 'white']],
    nose: { length: 8, diameter: 2.6, paint: 'white', kind: 'pointed' },
    lettering: [{ text: '누리', base: 14.6, size: 1.1, pitch: 2.4, paint: 'black' }, { text: '대한민국', base: 27.8, size: 0.7, pitch: 0.95, paint: 'black' }], flag: { country: 'kr', height: 36.4, width: 1.3 }, jointsFromPhotos: true,
  },

  // ─── China ───
  'long-march-2c': {
    height: 42, nozzle: 1, engines: YF_21,
    sections: [[1, 3.35, 'navy'], [22.3, 3.35, 'white'], [1.42, 3.35, 'white', 3.35, 'truss'], [7.757, 3.35, 'white']],
    nose: { length: 8.523, diameter: 3.35, paint: 'white', kind: 'double-cone' },
    bands: navyLines(0.4, 24.4, 33), lettering: [chinaAerospace(13, 1.3, 1.75), ink('CZ-2C', 28, 0.9, across)], emblems: [casc(20.4, 1.5)],
    strips: redDashes(3, 23), flag: { country: 'cn', height: 36, width: 2.2 }, fins: { count: 4, size: 1.05, paint: 'white' },
  },
  'long-march-2d': {
    height: 41.056, nozzle: 1, engines: YF_21,
    sections: [[0.8, 3.35, 'navy'], [21.1, 3.35, 'white'], [1.4, 3.35, 'white', 3.35, 'truss'], ['rest', 3.35, 'white']],
    nose: { length: 6.983, diameter: 3.35, paint: 'white', kind: 'double-cone', cap: 3.95 },
    bands: navyLines(0.36, 24.36, 33.7), lettering: [chinaAerospace(14.2, 1.3, 1.6), ink('CZ-2D', 28.2, 0.95, across), ink('CHN', 34.72, 0.42, across)],
    emblems: [casc(20.2, 1.6), longMarch(32, 1.45)], strips: redDashes(2.4, 21.8), flag: { country: 'cn', height: 35.4, width: 2.2 }, fins: { count: 4, size: 1.05, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-2f': {
    height: 58.34, nozzle: 1, engines: YF_21,
    sections: [[21.4, 3.35, 'white'], [1.3, 3.35, 'white', 3.35, 'ribbed'], [15.52, 3.35, 'white'], [1.6, 3.35, 'white', 3.8, 'ribbed']],
    nose: { length: 17.52, diameter: 3.8, paint: 'white', kind: 'crew' },
    boosters: { count: 4, length: 15.33, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 2.9, engines: single('yf-20'), nozzle: 0.7, base: 0.6, start: 45, bands: [[0.7, 1.05, 'navy'], [12.1, 0.3, 'navy']],
      fin: { root: 1.9, tip: 1.1, span: 0.75, sweep: 0.8 }, strips: [redChecks(2, 11.9, 0.36, 0)] },
    lettering: [ink('CZ-2F', 15.4, 0.8, { pitch: 1.05 }), chinaAerospace(24.9, 1.65, 2.05), { text: '神箭', base: 34.8, size: 1.3, pitch: 1.7, paint: 'bronze' }],
    emblems: [longMarch(20.6, 1.5), casc(32.8, 1.3)], strips: [redChecks(34.4, 39, 0.36, 50), redChecks(34.4, 39, 0.36, -50)], flag: { country: 'cn', height: 41.2, width: 2.3 },
  },
  'long-march-3b-e': {
    height: 56.326, nozzle: 1, engines: YF_21,
    sections: [[21.3, 3.35, 'white'], [1.1, 3.35, 'white', 3.35, 'truss'], [9.7, 3.35, 'white'], [3.6, 3.35, 'white', 3, 'ribbed'], ['rest', 3, 'white'], [1.7, 3, 'white', 4.2, 'ribbed']],
    nose: { length: 7.9, diameter: 4.2, paint: 'white', kind: 'double-cone', cap: 4 },
    boosters: { count: 4, length: 16.1, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 2.9, engines: single('yf-20'), nozzle: 0.7, base: 0.6, start: 45, bands: navyLines(0.26, 1.7, 12.9),
      fin: { root: 2.2, tip: 1, span: 1.35, sweep: 1.1 } },
    bands: navyLines(0.26, 23, 33.1, 46.4), lettering: [chinaAerospace(17.5, 1.15, 1.43), ink('CZ-3B', 28.8, 1.1, across)], emblems: [longMarch(25, 1.85), casc(39.2, 2)],
    flag: { country: 'cn', height: 49.3, width: 2.9 }, jointsFromPhotos: true,
  },
  'long-march-4b': {
    height: 44.1, nozzle: 1, engines: YF_21,
    sections: [[0.7, 3.35, 'navy'], [19.7, 3.35, 'white'], [0.4, 3.35, 'navy'], [1.3, 3.35, 'white', 3.35, 'truss'], [7.5, 3.35, 'white'], [2.5, 3.35, 'white', 2.9], ['rest', 2.9, 'white']],
    nose: { length: 8.5, diameter: 3.35, paint: 'white', kind: 'double-cone' },
    bands: navyLines(0.3, 35.1), lettering: [chinaAerospace(13.6, 1.2, 1.4), ink('CZ-4B', 28.9, 1, across), ink('CHN', 36.5, 0.42, across)],
    emblems: [casc(19.1, 1.4), longMarch(23.3, 1.35)], strips: [...redDashes(2.2, 21), ...redDashes(23.2, 28)], flag: { country: 'cn', height: 37.4, width: 2.3 }, fins: { count: 4, size: 1.05, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-4c': {
    height: 45.8, nozzle: 1, engines: YF_21,
    sections: [[0.7, 3.35, 'navy'], [19.7, 3.35, 'white'], [0.4, 3.35, 'navy'], [1.3, 3.35, 'white', 3.35, 'truss'], [7.5, 3.35, 'white'], [2.5, 3.35, 'white', 2.9], ['rest', 2.9, 'white']],
    nose: { length: 10, diameter: 3.8, paint: 'white', kind: 'double-cone' },
    bands: navyLines(0.3, 35.1), lettering: [chinaAerospace(13.6, 1.2, 1.4), ink('CZ-4C', 28.9, 1, across), ink('CHN', 38.2, 0.42, across)],
    emblems: [casc(19.1, 1.4), longMarch(23.3, 1.35)], strips: [...redDashes(2.2, 21), ...redDashes(23.2, 28)], flag: { country: 'cn', height: 39.1, width: 2.3 }, fins: { count: 4, size: 1.05, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-5': {
    height: 57, nozzle: 1.6, engines: [ring('yf-77', 2, 0.95, 90)],
    sections: [[2.6, 5, 'foam'], [21, 5, 'white'], [1.9, 5, 'white', 5, 'ribbed'], [6.4, 5, 'white'], [8.5, 5, 'white', 5, 'ribbed'], ['rest', 5, 'white'], [1.2, 5, 'white', 5.2, 'ribbed']],
    nose: { length: 11.1, diameter: 5.2, paint: 'white', kind: 'pointed', tip: 0.35, cap: 6.4 },
    boosters: { count: 4, length: 27.6, diameter: 3.35, paint: 'white', tip: 'leaning', tipLength: 4.9, engines: [ring('yf-100', 2, 0.78, 90)], nozzle: 1.2, base: 0.8, start: 45, bands: [[4.9, 1, 'grey']],
      fin: { root: 3.7, tip: 1.3, span: 1.6, sweep: 2 }, strips: [redChecks(6.2, 21.4, 0.34, 0)] },
    lettering: [chinaAerospace(33.4, 1.45, 1.82), ink('CHN', 46.6, 0.6, across)], emblems: [casc(41.5, 1.7)], flag: { country: 'cn', height: 47.9, width: 2.95 }, jointsFromPhotos: true,
  },
  'long-march-6': {
    height: 29, nozzle: 0.8, engines: single('yf-100'),
    sections: [[14.6, 3.35, 'white'], [1.6, 3.35, 'white', 2.25], ['rest', 2.25, 'white']],
    nose: { length: 5.7, diameter: 2.6, paint: 'white' },
    bands: navyLines(0.4, 14.4, 22), flag: { country: 'cn', height: 24.6 }, jointsFromPhotos: true,
  },
  'long-march-6a': {
    height: 50, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[29.1, 3.35, 'white'], [3.7, 3.35, 'white', 3.35, 'ribbed'], ['rest', 3.35, 'white'], [1.9, 3.35, 'white', 4.2, 'ribbed']],
    nose: { length: 9.1, diameter: 4.2, paint: 'white', cap: 4.6 },
    boosters: { count: 4, length: 15.1, diameter: 2, paint: 'white', tip: 'cone', tipLength: 2.9, engines: single('medium-solid'), nozzle: 0.6, base: 0.7, start: 45, bands: [[1.9, 0.65, 'navy'], [11.8, 0.32, 'navy']],
      fin: { root: 2.2, tip: 1, span: 0.95, sweep: 1.1 }, strips: [redChecks(2.7, 11.6, 0.34, 0)], joints: [7] },
    bands: navyLines(0.24, 30.3, 38.2), lettering: [chinaAerospace(22.5, 1.1, 1.24), ink('CZ-6A', 31.7, 0.9, across), ink('CHN', 42, 0.5, across)],
    emblems: [casc(28, 1.4), longMarch(36.5, 1.45)], strips: [redChecks(16.4, 30, 0.34, -40), redChecks(34.6, 38, 0.34, -40)], flag: { country: 'cn', height: 42.9, width: 2.5 }, jointsFromPhotos: true,
  },
  'long-march-6c': {
    height: 43, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[0.7, 3.35, 'navy'], [24, 3.35, 'white'], ['rest', 2.9, 'white']],
    nose: { length: 9, diameter: 3.8, paint: 'white' }, flag: { country: 'cn', height: 36 },
    lettering: [{ text: 'CZ-6C', base: 27, size: 1.1, paint: 'navy' }], jointsFromPhotos: true,
  },
  'long-march-7': {
    height: 53.1, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[23, 3.35, 'white'], [4.4, 3.35, 'white', 3.35, 'ribbed'], ['rest', 3.35, 'white'], [1.4, 3.35, 'white', 4.2, 'ribbed']],
    nose: { length: 11.3, diameter: 4.2, paint: 'white', cap: 3.6, tip: 1 },
    boosters: { count: 4, length: 27, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 3.1, engines: single('yf-100'), nozzle: 1.1, base: 0.4, start: 45, bands: navyLines(0.4, 1.2, 23.7),
      fin: { root: 1.9, tip: 1, span: 0.8, sweep: 0.9 }, strips: [redChecks(2.6, 23.5, 0.34, 0)] },
    bands: navyLines(0.3, 24.1, 40.1, 49.3), lettering: [ink('CZ-7', 14.6, 1.3, { pitch: 1.75 }), chinaAerospace(34, 0.95, 1.13)], emblems: [longMarch(22.3, 1.2), casc(38.6, 0.95)],
    flag: { country: 'cn', height: 45.7, width: 2.9 }, jointsFromPhotos: true,
  },
  'long-march-7a': {
    height: 60.13, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[23, 3.35, 'white'], [4.4, 3.35, 'white', 3.35, 'ribbed'], [10, 3.35, 'white'], [1.6, 3.35, 'white', 3, 'ribbed'], ['rest', 3, 'white'], [1.7, 3, 'white', 4.2, 'ribbed']],
    nose: { length: 7.9, diameter: 4.2, paint: 'white', cap: 3.9, tip: 1 },
    boosters: { count: 4, length: 27, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 3.1, engines: single('yf-100'), nozzle: 1.1, base: 0.4, start: 45, bands: navyLines(0.4, 1.2, 23.7),
      fin: { root: 1.9, tip: 1, span: 0.8, sweep: 0.9 }, strips: [redChecks(2.6, 23.5, 0.34, 0)] },
    bands: navyLines(0.3, 24.1, 37.4), lettering: [ink('CZ-7A', 13.6, 1.2, { pitch: 1.6 }), chinaAerospace(30, 0.95, 1.13)], emblems: [longMarch(22.3, 1.2)], flag: { country: 'cn', height: 53, width: 2.9 }, jointsFromPhotos: true,
  },
  'long-march-8': {
    height: 50.34, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[23.883, 3.35, 'white'], [4.2, 3.35, 'white', 3, 'ribbed'], ['rest', 3, 'white'], [1.4, 3, 'white', 4.2, 'ribbed']],
    nose: { length: 11.482, diameter: 4.2, paint: 'white', cap: 3.9, tip: 1 },
    boosters: { count: 2, length: 26.903, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 2.9, engines: single('yf-100'), nozzle: 1.1, base: 0.4, bands: navyLines(0.4, 1.2, 23.8),
      fin: { root: 1.9, tip: 1, span: 0.8, sweep: 0.9 } },
    bands: navyLines(0.3, 24.3, 37.3, 46.6), lettering: [ink('CZ-8', 14.8, 1.25, { pitch: 1.7 }), chinaAerospace(31, 0.95, 1.13)], emblems: [casc(35.8, 1.1)], flag: { country: 'cn', height: 43.6, width: 2.6 },
  },
  'long-march-8a': {
    height: 50.5, nozzle: 1.2, engines: [ring('yf-100', 2, 0.78, 90)],
    sections: [[23.883, 3.35, 'white'], [3.4, 3.35, 'white', 3.35, 'ribbed'], ['rest', 3.35, 'white'], [1.9, 3.35, 'white', 5.2, 'ribbed']],
    nose: { length: 11.6, diameter: 5.2, paint: 'white', kind: 'pointed', tip: 0.4, cap: 7 },
    boosters: { count: 2, length: 26.903, diameter: 2.25, paint: 'white', tip: 'cone', tipLength: 2.9, engines: single('yf-100'), nozzle: 1.1, base: 0.4, bands: navyLines(0.4, 1.2, 23.8),
      fin: { root: 1.9, tip: 1, span: 0.8, sweep: 0.9 } },
    bands: navyLines(0.3, 24.3), lettering: [ink('CZ-8A', 13.4, 1.2, { pitch: 1.65 }), chinaAerospace(30, 0.95, 1.13)], emblems: [casc(34.8, 1.1)], flag: { country: 'cn', height: 39.6, width: 2.6 }, jointsFromPhotos: true,
  },
  'long-march-12': {
    height: 62, nozzle: 1.2, engines: [ring('yf-100', 4, 1.05, 45)],
    sections: [[3.4, 3.8, 'white', 3.8, 'riveted'], [33.2, 3.8, 'white'], [5, 3.8, 'white', 3.8, 'ribbed'], ['rest', 3.8, 'white'], [2.1, 3.8, 'white', 4.2, 'ribbed']],
    nose: { length: 12, diameter: 4.2, paint: 'white', kind: 'pointed', tip: 0.35, cap: 7 },
    bands: navyLines(0.36, 4.8, 37.6, 47.6), lettering: [chinaAerospace(28.7, 1.35, 1.52), ink('CZ-12', 40, 0.9, across), ink('CHN', 52.1, 0.45, across)], emblems: [casc(34.8, 1.7), longMarch(45.5, 1.6)],
    flag: { country: 'cn', height: 53, width: 2.3 }, jointsFromPhotos: true,
  },
  'long-march-12a': {
    height: 69, nozzle: 1.2, engines: cluster('longyun-70', 8, 1.28),
    sections: [[42, 3.8, 'white'], [4, 3.8, 'black'], ['rest', 3.8, 'white']],
    nose: { length: 12, diameter: 4.2, paint: 'white' }, flag: { country: 'cn', height: 60 },
    gridFins: { count: 4, height: 45, size: 1.6 }, legs: { count: 4, length: 9.6, paint: 'white' }, jointsFromPhotos: true,
  },
  'long-march-12b': {
    height: 72, nozzle: 1.2, engines: cluster('yf-102', 8, 1.5),
    sections: [[43, 4.37, 'white'], [3, 4.37, 'grey'], ['rest', 4.37, 'white']],
    nose: { length: 12, diameter: 4.37, paint: 'white' }, flag: { country: 'cn', height: 63 },
    gridFins: { count: 4, height: 44.4, size: 1.8 }, legs: { count: 4, length: 10, paint: 'white' }, jointsFromPhotos: true,
  },
  'kinetica-1': {
    height: 30, nozzle: 0.6, engines: single('medium-solid'),
    sections: [[11.6, 2.65, 'white'], [6.2, 2.65, 'white'], ['rest', 2.65, 'white']],
    nose: { length: 6.4, diameter: 2.65, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 24.2 }, jointsFromPhotos: true,
  },
  'kinetica-2': {
    height: 53, nozzle: 1, engines: [ring('yf-102', 3, 0.85)],
    sections: [[27, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 12, diameter: 4.2, paint: 'white' },
    boosters: { count: 2, length: 29, diameter: 3.35, paint: 'white', tip: 'cone', engines: [ring('yf-102', 3, 0.85)], nozzle: 1, base: 1 }, jointsFromPhotos: true,
  },
  'zhuque-2e': {
    height: 55, nozzle: 1.1, engines: [ring('tq-12', 4, 1.07, 45)],
    sections: [[33, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 10, diameter: 3.35, paint: 'white' }, flag: { country: 'cn', height: 46.6 }, bands: [[33.6, 0.5, 'grey']], jointsFromPhotos: true,
  },
  'zhuque-3': {
    height: 66.1, nozzle: 1.2, engines: cluster('tq-12a', 8, 1.63),
    sections: [[41, 4.5, 'steel'], [2.6, 4.5, 'white'], ['rest', 4.5, 'steel']],
    nose: { length: 12, diameter: 4.5, paint: 'white' }, lettering: [{ text: 'LANDSPACE', base: 14, size: 1.9, paint: 'black' }],
    flag: { country: 'cn', height: 56.4 }, gridFins: { count: 4, height: 41, size: 1.9 }, legs: { count: 4, length: 10, paint: 'steel' }, jointsFromPhotos: true,
  },
  'tianlong-3': {
    height: 72, nozzle: 1.2, engines: cluster('th-12', 8, 1.3),
    sections: [[44, 3.8, 'white'], [2, 3.8, 'grey'], ['rest', 3.8, 'white']],
    nose: { length: 12, diameter: 3.8, paint: 'white' }, flag: { country: 'cn', height: 62.6 }, jointsFromPhotos: true,
  },
  'pallas-1': {
    height: 52, nozzle: 1, engines: cluster('cq-50', 6, 1.05),
    sections: [[31, 3.35, 'white'], ['rest', 3.35, 'white']],
    nose: { length: 11, diameter: 4.2, paint: 'white' }, flag: { country: 'cn', height: 43 }, bands: [[31.4, 0.35, 'red'], [40, 0.35, 'red']], jointsFromPhotos: true,
  },
  'long-march-11': {
    height: 20.8, nozzle: 0.5, engines: single('medium-solid'),
    sections: [[9.4, 2, 'white'], [3.2, 2, 'white'], ['rest', 2, 'white']],
    nose: { length: 4.6, diameter: 2, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 16.4 },
    bands: [[9.8, 0.25, 'black'], [13, 0.25, 'black']], jointsFromPhotos: true,
  },
  'kuaizhou-1a': {
    height: 19.4, nozzle: 0.4, engines: single('small-solid'),
    sections: [[8.6, 1.4, 'white'], [2, 1.4, 'grey'], ['rest', 1.4, 'white']],
    nose: { length: 4.2, diameter: 1.4, paint: 'white', kind: 'pointed' }, flag: { country: 'cn', height: 16 }, fins: { count: 4, size: 0.9, paint: 'white' }, jointsFromPhotos: true,
  },
  'hyperbola-1': {
    height: 24, nozzle: 0.4, engines: single('small-solid'),
    sections: [[10, 1.4, 'white'], [4.4, 1.4, 'white'], ['rest', 1.4, 'white']],
    nose: { length: 4.6, diameter: 1.65, paint: 'white' }, flag: { country: 'cn', height: 20 },
    bands: [[2, 0.7, 'red'], [2.7, 0.5, 'bronze']], fins: { count: 4, size: 0.9, paint: 'black' }, jointsFromPhotos: true,
  },

  // ─── History ───
  'saturn-v': {
    height: 110.6, nozzle: 5.87, engines: [{ engine: 'f-1', count: 1 }, ring('f-1', 4, 4.62, 45)],
    sections: [[36.19, 10.06, 'white'], [24.84, 10.06, 'white'], [5.77, 10.06, 'white', 6.6], [13, 6.6, 'white'], ['rest', 6.6, 'white', 3.91]],
    nose: { length: 16.4, diameter: 3.91, paint: 'white', kind: 'apollo' }, design: 'saturn', jointsFromPhotos: true,
  },

  // ─── Others ───
  'shavit-2': {
    height: 26.4, nozzle: 0.4, engines: single('small-solid'),
    sections: [[10.4, 1.35, 'white'], [8.6, 1.35, 'white'], [0.6, 1.35, 'black'], ['rest', 1.35, 'white']],
    nose: { length: 3, diameter: 1.35, paint: 'white', kind: 'pointed' }, flag: { country: 'il', height: 16 }, jointsFromPhotos: true,
  },
  simorgh: {
    height: 25.9, nozzle: 0.5, engines: [ring('simorgh-main', 4, 0.6, 45)],
    sections: [[0.8, 2.4, 'red'], [15, 2.4, 'white'], [1.5, 2.4, 'white', 1.5], ['rest', 1.5, 'white']],
    nose: { length: 3.4, diameter: 1.6, paint: 'white', kind: 'pointed' }, bands: [[7, 2.4, 'blue']],
    fins: { count: 4, size: 0.8, paint: 'red' }, jointsFromPhotos: true,
  },
  qased: {
    height: 18.6, nozzle: 0.4, engines: single('small-solid'),
    sections: [[10, 1.25, 'white'], [0.8, 1.25, 'white', 1], ['rest', 1, 'white']],
    nose: { length: 2.2, diameter: 1, paint: 'white' }, fins: { count: 4, size: 0.9, paint: 'white' }, jointsFromPhotos: true,
  },
  'hanbit-nano': {
    height: 21.8, nozzle: 0.4, engines: single('small-solid'),
    sections: [[12, 1.4, 'white'], [0.5, 1.4, 'black'], ['rest', 1.4, 'white']],
    nose: { length: 4, diameter: 1.4, paint: 'white', kind: 'pointed' }, flag: { country: 'kr', height: 15 },
    lettering: [{ text: 'INNOSPACE', base: 2.4, size: 0.8, paint: 'navy' }], jointsFromPhotos: true,
  },
};

/** Put together from NASA's model of the orbiter and a tank and boosters of the published sizes (components/sites/models/rocket/shuttle.ts). */
export const SHUTTLE = {
  height: 56.1, orbiterFile: 'shuttle-orbiter',
  tank: { length: 46.9, diameter: 8.4 }, booster: { length: 45.4, diameter: 3.71 },
};

export const hasRocketModel = (id: string): boolean => id in ROCKET_SHAPES || id === 'space-shuttle';
export const rocketHeight = (id: string): number => ROCKET_SHAPES[id]?.height ?? SHUTTLE.height;
