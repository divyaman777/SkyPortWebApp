/**
 * optics.ts
 *
 * What a VR viewer does to a picture. Each eye looks through a lens at its half
 * of the phone, and the lens spreads the picture outwards. So every point of the
 * screen has to show what lies in the direction in which the eye really sees it.
 *
 * "Slopes" here are tangents of angles, to the side of a lens's axis or above it.
 */

/** Lengths in millimetres. */
export interface Viewer {
  name: string;
  hint: string;
  lensesApart: number;
  /** From the lens to the screen. */
  toScreen: number;
  /** A slope r on the screen is seen at r × (1 + a r² + b r⁴). */
  bend: readonly [a: number, b: number];
}

/** Google's own numbers for its two viewers, as published in cardboard-vr-display (Apache-2.0). */
export const VIEWERS = {
  cardboard: { name: 'Cardboard', hint: 'From 2015 on, with a button', lensesApart: 64, toScreen: 39, bend: [0.34, 0.55] },
  cardboard2014: { name: 'First Cardboard', hint: 'From 2014, with a magnet', lensesApart: 60, toScreen: 42, bend: [0.441, 0.156] },
} as const satisfies Record<string, Viewer>;
export type ViewerId = keyof typeof VIEWERS;

/** Lenses this wide, seen from this close, end here: farther out nothing has to be drawn. */
const [LENS_RADIUS, EYE_TO_LENS] = [18.5, 17];
export const WIDEST = LENS_RADIUS / EYE_TO_LENS;

export const seenThrough = ({ bend: [a, b] }: Viewer, slope: number): number => slope * (1 + a * slope ** 2 + b * slope ** 4);

/** How far a picture reaches to each side of straight ahead. */
export interface Reach { left: number; right: number; up: number; down: number }

export interface EyeView {
  /** -1 = left, 1 = right. */
  side: -1 | 1;
  /** Where the lens stands on the screen, in shares of its width and height, from the lower left. */
  lens: { x: number; y: number };
  reach: Reach;
}

export interface TwoEyes {
  left: EyeView;
  right: EyeView;
  /** Slope across the whole screen, as if the lens did not bend anything. */
  screen: { width: number; height: number };
  /** Of a picture for one eye, slopes. */
  width: number;
  height: number;
}

/** @param screen the picture held sideways, millimetres; `lensHeight`: of the lenses above its lower edge */
export function eyesFor(viewer: Viewer, screen: { width: number; height: number; lensHeight: number }): TwoEyes {
  const { lensesApart, toScreen } = viewer;
  const seen = (millimetres: number): number => Math.min(WIDEST, seenThrough(viewer, Math.max(0, millimetres) / toScreen));
  const [inner, outer] = [seen(lensesApart / 2), seen((screen.width - lensesApart) / 2)];
  const [up, down] = [seen(screen.height - screen.lensHeight), seen(screen.lensHeight)];
  const eye = (side: -1 | 1): EyeView => ({
    side,
    lens: { x: 0.5 + (side * lensesApart) / 2 / screen.width, y: screen.lensHeight / screen.height },
    reach: { left: side < 0 ? outer : inner, right: side < 0 ? inner : outer, up, down },
  });
  return { left: eye(-1), right: eye(1), screen: { width: screen.width / toScreen, height: screen.height / toScreen }, width: inner + outer, height: up + down };
}

/**
 * Pixels for the picture of one eye: as sharp as the screen in the middle of the lens, or as many as the phone can afford.
 * @param screen in pixels; each eye is drawn in a corner of it first, and has to fit in there
 * @param mostPixels for both eyes together
 */
export function eyePixels(eyes: TwoEyes, screen: { width: number; height: number }, mostPixels: number): { width: number; height: number } {
  const sharpest = screen.width / eyes.screen.width; // for a slope of 1
  const affordable = Math.sqrt(mostPixels / 2 / (eyes.width * eyes.height));
  const perSlope = Math.min(sharpest, affordable, (screen.width - 2) / eyes.width, (screen.height - 2) / eyes.height);
  return { width: 2 * Math.round((eyes.width * perSlope) / 2), height: 2 * Math.round((eyes.height * perSlope) / 2) };
}

/** A symmetrical lens that sees all that either eye sees: for what is loaded and lit once for both. */
export function coverOf({ left: { reach } }: TwoEyes): { fov: number; aspect: number } {
  const [wide, high] = [Math.max(reach.left, reach.right), Math.max(reach.up, reach.down)];
  return { fov: (2 * Math.atan(high) * 180) / Math.PI, aspect: wide / high };
}

const WINDOW_LONG_SIDE = 88; // degrees
/** Without a viewer, the phone is a window: the angle from its bottom to its top. */
export function windowLens(aspect: number): number {
  const long = Math.tan((WINDOW_LONG_SIDE * Math.PI) / 360);
  return (2 * Math.atan(aspect > 1 ? long / aspect : long) * 180) / Math.PI;
}
