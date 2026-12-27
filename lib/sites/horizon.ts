/** The land from the edge of a place's own ground out to the horizon (scripts/sites/closeups/horizon.py). */

import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { load } from '@/lib/remembered-fetch';

export const HORIZON_SIZE_M = 120_000;
export const HORIZON_SIDE = 257;
const EARTH_RADIUS_M = 6_371_000;
/** Air bends light a little around the Earth, as if that were larger by this factor. */
const REFRACTION = 7 / 6;

/** How far the Earth has curved away below the horizontal plane at this distance, metres. */
export const curvatureDrop = (metres: number): number => metres ** 2 / (2 * EARTH_RADIUS_M * REFRACTION);

/** Metres above the sea, rows from north to south. */
export async function loadHorizon(placeId: string): Promise<Float32Array> {
  const response = await load(`/data/sites/horizon/${placeId}.heights`);
  const bytes = gunzipSync(new Uint8Array(await response.arrayBuffer()));
  const steps = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  let metres = 0;
  return Float32Array.from(steps, step => (metres += step));
}
