export type Ink = CanvasRenderingContext2D;

/**
 * A canvas to paint a post on. The processor paints it, not the graphics chip:
 * on some Android phones the chip loses stars and trails when one canvas is
 * drawn onto another, and it was slower there as well.
 */
export function newPaper({ width, height }: { width: number; height: number }, { alpha = true } = {}): [HTMLCanvasElement, Ink] {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  return [canvas, canvas.getContext('2d', { alpha, willReadFrequently: true })!];
}
