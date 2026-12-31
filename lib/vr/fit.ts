/**
 * fit.ts
 *
 * How large the screen really is. A picture for two eyes only comes together if
 * its halves stand as far apart as the lenses, and no web page is told the size
 * of a screen. Apple publishes it; on other phones a bank card tells it.
 */

import { VIEWERS, type ViewerId } from './optics';

/** The short side of every bank card in the world (ISO/IEC 7810); the long one does not fit on a phone held upright. */
export const CARD_SIDE_MM = 53.98;
const MM_PER_INCH = 25.4;
/** iPhones with three pixels to a point have 460 of them to an inch, those with two have 326. */
const IPHONE = { sharp: 460 / 3, plain: 326 / 2 };
/** Points to an inch of most Android phones: between 138 and 164. */
const ANDROID = 150;
/** A card can be measured within this range, points for each millimetre. */
export const [FEWEST, MOST] = [4.8, 7.2];
/** The most at which a card still lies within a screen of this width, or null if it is wider than such a phone at all. */
export function mostForCard(screenWidth: number, guess: number): number | null {
  const most = Math.min(MOST, screenWidth / CARD_SIDE_MM);
  return guess <= most ? most : null;
}

export interface Fit { viewer: ViewerId; pointsPerMm: number }

export function guessPointsPerMm(isIPhone: boolean, pixelRatio: number): number {
  return (isIPhone ? (pixelRatio > 2.5 ? IPHONE.sharp : IPHONE.plain) : ANDROID) / MM_PER_INCH;
}

const STORAGE_KEY = 'skyport_vr_fit';

const isMeasured = (value: unknown): value is number => typeof value === 'number' && value >= FEWEST && value <= MOST;

export function readFit(): Fit {
  const isIPhone = /iPhone/.test(navigator.userAgent);
  const fallback: Fit = { viewer: 'cardboard', pointsPerMm: guessPointsPerMm(isIPhone, devicePixelRatio) };
  try {
    const { viewer, pointsPerMm } = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') ?? {};
    return {
      viewer: Object.hasOwn(VIEWERS, String(viewer)) ? viewer : fallback.viewer,
      pointsPerMm: isMeasured(pointsPerMm) ? pointsPerMm : fallback.pointsPerMm,
    };
  } catch {
    return fallback; // nothing may be stored here, or it is not ours
  }
}

export function rememberFit(fit: Fit): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fit));
  } catch { /* it is asked again next time */ }
}
