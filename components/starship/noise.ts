/** Smooth noise in three dimensions that repeats without a seam, for flames and smoke. */

import * as THREE from 'three';

const SIDE = 48;
/** Waves per side of each layer, and their share. */
const OCTAVES = [[4, 0.52], [9, 0.3], [20, 0.18]] as const;

let texture: THREE.Data3DTexture | null = null;

/** Two independent noises in red and green. Made once and kept: every flame uses it. */
export function noiseTexture(): THREE.Data3DTexture {
  if (texture) return texture;
  const data = new Uint8Array(SIDE ** 3 * 2);
  let seed = 7;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (const channel of [0, 1]) {
    const sum = new Float32Array(SIDE ** 3);
    for (const [waves, share] of OCTAVES) {
      const lattice = Float32Array.from({ length: waves ** 3 }, random);
      const axis = Array.from({ length: SIDE }, (_, i) => {
        const at = (i / SIDE) * waves;
        const f = at % 1;
        return { low: Math.floor(at), high: (Math.floor(at) + 1) % waves, share: f * f * (3 - 2 * f) };
      });
      let k = 0;
      for (const z of axis) for (const y of axis) for (const x of axis) {
        const row = (j: number, i: number) => {
          const start = (j * waves + i) * waves;
          return lattice[start + x.low] * (1 - x.share) + lattice[start + x.high] * x.share;
        };
        const sheet = (j: number) => row(j, y.low) * (1 - y.share) + row(j, y.high) * y.share;
        sum[k++] += share * (sheet(z.low) * (1 - z.share) + sheet(z.high) * z.share);
      }
    }
    // Layers added up crowd around the middle: stretched, so that all values from 0 to 1 occur
    sum.forEach((value, k) => { data[k * 2 + channel] = THREE.MathUtils.clamp((value - 0.5) * 1.75 + 0.5, 0, 1) * 255; });
  }
  texture = new THREE.Data3DTexture(data, SIDE, SIDE, SIDE);
  Object.assign(texture, {
    format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true,
  });
  return texture;
}
