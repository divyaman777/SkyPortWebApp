/**
 * Rocket engines by the size of their bells, metres. Exit diameters and area
 * ratios are the makers' figures as collected in the engines' Wikipedia
 * articles (December 2026), unless marked `isDerived`: nobody publishes those,
 * so they follow from thrust and chamber pressure, or from photographs beside
 * a stage of known width.
 */

export interface EngineSpec {
  /** Diameter of the bell at its exit. */
  exit: number;
  /** Exit area over throat area. */
  ratio: number;
  /** Throat to exit. */
  bell: number;
  colour: string;
  inside?: string;
  /** Stiffening rings: shares of the bell's length above its exit. */
  bands?: readonly number[];
  bandColour?: string;
  /** Ring pipe that feeds coolant to the wall, same measure. */
  manifold?: number;
  /** Several chambers on one pump: their number and distance from the middle. */
  chambers?: { count: number; radius: number; start: number };
  /** A turbine exhaust pipe that ends beside the bell. */
  exhaust?: true;
  /** No pumps beside the chamber: solid motors and steering chambers. */
  isPlain?: true;
  isDerived?: true;
}

/** A bell cut to 80 % of a 15° cone of the same areas: the usual choice, and the length where none is published. */
const usualBell = (exit: number, ratio: number): number => (0.8 * (exit / 2) * (1 - 1 / Math.sqrt(ratio))) / Math.tan((15 * Math.PI) / 180);

function engine(exit: number, ratio: number, colour: string, more: Partial<EngineSpec> = {}): EngineSpec {
  return { exit, ratio, colour, bell: usualBell(exit, ratio), ...more };
}

const [DARK_STEEL, COPPERY, PALE_STEEL, CHARRED] = ['#6f6a66', '#7d6552', '#a9aaa9', '#4a4644'];

export const ENGINES = {
  'merlin-1d': engine(0.92, 16, '#6b6058', { bands: [0.3], manifold: 0.05, exhaust: true }),
  'raptor-3': engine(1.3, 34.34, '#8f8d8b', { manifold: 0.04 }),
  'raptor-vacuum': engine(2.3, 80, '#8f8d8b', { bands: [0.2, 0.4, 0.6], isDerived: true }),
  // Rings where NASA's model of the Space Launch System has them
  'rs-25': engine(2.44, 78, '#b5b3ae', { bell: 3.07, bands: [0.12, 0.23, 0.34, 0.44, 0.54, 0.64, 0.74, 0.83], manifold: 0.03, bandColour: '#6f6c68' }),
  'f-1': engine(3.72, 16, '#a3a19b', { bands: [0.09, 0.18, 0.27, 0.36, 0.47, 0.54, 0.61, 0.68, 0.75, 0.82], manifold: 0.42, bandColour: '#8f8d88' }),
  'rd-180': engine(1.45, 36.87, COPPERY, { chambers: { count: 2, radius: 0.85, start: 90 }, bands: [0.35, 0.6], manifold: 0.05 }),
  'rd-191': engine(1.45, 37, COPPERY, { bands: [0.35, 0.6], manifold: 0.05 }),
  'rd-171': engine(1.45, 36.87, COPPERY, { chambers: { count: 4, radius: 1.17, start: 45 }, bands: [0.35, 0.6], manifold: 0.05 }),
  'be-4': engine(1.9, 26, '#77716c', { bands: [0.3, 0.55], manifold: 0.05, isDerived: true }),
  rutherford: engine(0.25, 14, DARK_STEEL, { isDerived: true }),
  'reaver-1': engine(0.6, 15, COPPERY, { manifold: 0.05, isDerived: true }),
  aquila: engine(0.42, 14, DARK_STEEL, { isDerived: true }),
  'rd-107a': engine(0.72, 18.9, '#8a7a6a', { chambers: { count: 4, radius: 0.52, start: 45 }, bands: [0.25, 0.5], manifold: 0.05 }),
  'rd-107-steering': engine(0.32, 12, '#8a7a6a', { isPlain: true, isDerived: true }),
  'rd-276': engine(1.43, 26.2, DARK_STEEL, { bands: [0.3, 0.6], manifold: 0.05 }),
  'vulcain-2.1': engine(2.1, 58, PALE_STEEL, { bands: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], manifold: 0.55, exhaust: true, isDerived: true }),
  vikas: engine(0.99, 13.9, PALE_STEEL, { bands: [0.3, 0.6], isDerived: true }),
  'le-9': engine(1.93, 37, PALE_STEEL, { bands: [0.15, 0.3, 0.45], manifold: 0.5, isDerived: true }),
  'kre-075': engine(0.81, 12, COPPERY, { manifold: 0.05, exhaust: true }),
  'yf-20': engine(0.84, 12.69, DARK_STEEL, { bands: [0.3, 0.6], exhaust: true }),
  'yf-77': engine(1.45, 49, PALE_STEEL, { bands: [0.2, 0.4, 0.6], manifold: 0.05 }),
  'yf-100': engine(1.34, 35, COPPERY, { bands: [0.35, 0.6], manifold: 0.05 }),
  'yf-102': engine(1, 20, DARK_STEEL, { manifold: 0.05, exhaust: true, isDerived: true }),
  'longyun-70': engine(0.95, 25, DARK_STEEL, { manifold: 0.05, isDerived: true }),
  'tq-12': engine(1.5, 45, COPPERY, { bands: [0.35], manifold: 0.05 }),
  // Nothing is published for the engine of Zhuque-3: this is the widest bell of which nine fit under 4.5 m
  'tq-12a': engine(1.24, 45, COPPERY, { bands: [0.35], manifold: 0.05, isDerived: true }),
  'th-12': engine(1, 20, DARK_STEEL, { manifold: 0.05, exhaust: true, isDerived: true }),
  'cq-50': engine(0.9, 16, DARK_STEEL, { manifold: 0.05, isDerived: true }),
  'simorgh-main': engine(0.65, 12, DARK_STEEL, { isDerived: true }),
  // Solid motors: a charred, smooth cone
  'booster-nozzle': engine(3.8, 7.72, CHARRED, { bell: 3.4, isPlain: true }),
  's200-nozzle': engine(3.0, 12.1, CHARRED, { isPlain: true, isDerived: true }),
  'large-solid': engine(1.9, 14, CHARRED, { isPlain: true, isDerived: true }),
  'medium-solid': engine(1.1, 11, CHARRED, { isPlain: true, isDerived: true }),
  'small-solid': engine(0.7, 10, CHARRED, { isPlain: true, isDerived: true }),
} satisfies Record<string, EngineSpec>;

export type EngineName = keyof typeof ENGINES;

/** Engines of one kind on a circle around the middle of a stage. */
export interface EngineGroup {
  engine: EngineName;
  count: number;
  /** Radius of the circle. */
  radius?: number;
  /** Heading of the first, degrees. */
  start?: number;
  /** How much lower than the others their exits are. */
  drop?: number;
  /** Leans outwards, degrees. */
  tilt?: number;
}
