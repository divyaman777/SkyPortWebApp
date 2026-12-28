import type { Quality } from './view-store';

/** Pixels per point for a film that fills the window: as sharp as the screen, but on a very large one not more than `mostPixels` in all. */
export function sharpestPicture(quality: Quality, mostPixels: number): number {
  const affordable = Math.sqrt(mostPixels / (window.innerWidth * window.innerHeight));
  return Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.5, Math.max(1, affordable));
}
