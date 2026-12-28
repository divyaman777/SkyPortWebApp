/** Round lumps of several sizes that repeat without a seam: what the edge of a thick cloud looks like from close up. */

import * as THREE from 'three';

const SIDE = 64;
/** Lumps per side of each layer: the first two go into red, the last two into green. */
const LAYERS = [{ lumps: 4, channel: 0, share: 0.64 }, { lumps: 9, channel: 0, share: 0.36 }, { lumps: 14, channel: 1, share: 0.58 }, { lumps: 26, channel: 1, share: 0.42 }] as const;

let texture: THREE.Data3DTexture | null = null;

/** Adds 1 in the middle of each lump, falling to 0 between them. */
function addLumps(sum: Float32Array, lumps: number, share: number, random: () => number): void {
  const middles = Float32Array.from({ length: lumps ** 3 * 3 }, random);
  const around = [-1, 0, 1];
  let at = 0;
  for (let z = 0; z < SIDE; z++) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const [px, py, pz] = [(x * lumps) / SIDE, (y * lumps) / SIDE, (z * lumps) / SIDE];
    const [i, j, k] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let nearest = 9;
    for (const c of around) for (const b of around) for (const a of around) {
      const n = (((k + c + lumps) % lumps) * lumps + ((j + b + lumps) % lumps)) * lumps + ((i + a + lumps) % lumps);
      const [dx, dy, dz] = [i + a + middles[n * 3] - px, j + b + middles[n * 3 + 1] - py, k + c + middles[n * 3 + 2] - pz];
      nearest = Math.min(nearest, dx * dx + dy * dy + dz * dz);
    }
    sum[at++] += share * Math.max(0, 1 - Math.sqrt(nearest));
  }
}

/** Made once and kept. */
export function billowTexture(): THREE.Data3DTexture {
  if (texture) return texture;
  let seed = 11;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const sums = [new Float32Array(SIDE ** 3), new Float32Array(SIDE ** 3)];
  for (const { lumps, channel, share } of LAYERS) addLumps(sums[channel], lumps, share, random);
  const data = new Uint8Array(SIDE ** 3 * 2);
  sums.forEach((sum, channel) => {
    const [low, high] = sum.reduce(([a, b], value) => [Math.min(a, value), Math.max(b, value)], [9, -9]);
    sum.forEach((value, k) => { data[k * 2 + channel] = ((value - low) / (high - low)) * 255; });
  });
  texture = new THREE.Data3DTexture(data, SIDE, SIDE, SIDE);
  Object.assign(texture, {
    format: THREE.RGFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true,
  });
  return texture;
}
