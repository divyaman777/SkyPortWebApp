/** What is known about the depth of nebulae, galaxies and clusters, so that they can be shown in 3D. */

import type { GasShape } from '@/components/solar/deep-sky-3d/gas-volume';
import clouds from './clouds.json';

/** How the third dimension is known, from best to least. */
export type DepthBasis = 'measured' | 'model' | 'estimate';

/** Written by scripts/build-deep-sky-3d.mjs. */
export interface DeepSkyShape extends GasShape {
  basis: DepthBasis;
  /** What the shape rests on, in a sentence. */
  why: string;
  source: string;
}

export const DEPTH_BASIS: Record<DepthBasis, string> = {
  measured: 'Depth: measured',
  model: 'Depth: from a scientific model',
  estimate: 'Depth: an estimate',
};

const SHAPES = clouds as unknown as Record<string, DeepSkyShape>;

export const shapeOf = (id: string): DeepSkyShape | undefined => SHAPES[id];
