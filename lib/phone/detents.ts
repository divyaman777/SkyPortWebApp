/** The three heights at which a sheet rests, and which of them it goes to when it is let go. */

export const DETENTS = ['peek', 'half', 'full'] as const;
export type Detent = (typeof DETENTS)[number];
/** Visible height of the sheet at each of them, in pixels. */
export type DetentHeights = Record<Detent, number>;

const HALF_SHARE = 0.54;
const COASTING_S = 0.18; // how far a flick carries it on

/** @param peek height of what always stays visible  @param top what has to stay free above a sheet at its fullest */
export function detentHeights(windowHeight: number, peek: number, top: number): DetentHeights {
  const full = Math.max(120, windowHeight - top);
  const low = Math.min(peek, full);
  return { peek: low, half: Math.min(full, Math.max(low, Math.round(windowHeight * HALF_SHARE))), full };
}

/**
 * @param visible height at which it was let go
 * @param velocity pixels per second, upwards positive
 * @returns where it comes to rest, or 'closed' if it was pushed off the screen and may leave it
 */
export function settle(visible: number, velocity: number, heights: DetentHeights, canClose: boolean): Detent | 'closed' {
  const landing = visible + velocity * COASTING_S;
  if (canClose && landing < heights.peek * 0.6) return 'closed';
  return DETENTS.reduce((best, detent) => (Math.abs(heights[detent] - landing) < Math.abs(heights[best] - landing) ? detent : best));
}

/** Past its highest and lowest place a sheet follows the finger only a little. */
export function resist(visible: number, { full }: DetentHeights, lowest: number): number {
  if (visible > full) return full + (visible - full) * 0.12;
  if (visible < lowest) return lowest - (lowest - visible) * 0.35;
  return visible;
}
