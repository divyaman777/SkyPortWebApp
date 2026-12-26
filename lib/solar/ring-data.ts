/** Saturn's rings, measured by Cassini. File format: bakeRings() in scripts/build-solar-maps.mjs. */

import * as THREE from 'three';

export const RING_FROM_KM = 72000;
export const RING_TO_KM = 142000;
const SAMPLES = 4096;
const ROWS = 3;

let loading: Promise<THREE.DataTexture> | null = null;

/** Rows: colour of the sunlit side, colour of the unlit side, optical depth ÷ 5. */
export function loadRings(): Promise<THREE.DataTexture> {
  loading ??= fetch('/textures/solar/rings.bin')
    .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status} for the ring data`))))
    .then(buffer => {
      const texture = new THREE.DataTexture(new Uint8Array(buffer), SAMPLES, ROWS, THREE.RGBAFormat);
      texture.minFilter = texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    })
    .catch(err => {
      loading = null; // a later visit may try again
      throw err;
    });
  return loading;
}

/**
 * Shader function: how much light the rings let through, averaged over the
 * stretch of ring one pixel covers so that thin gaps do not turn jagged.
 */
export const RING_SHADER = /* glsl */ `
  const int RING_TAPS = 8;
  float ringPlace(float u, float width, int k) { return clamp(u + width * ((float(k) + 0.5) / float(RING_TAPS) - 0.5), 0.0, 1.0); }
  float ringDepth(sampler2D rings, float u) { return texture2D(rings, vec2(u, 5.0 / 6.0)).r * 5.0; }
  float throughRings(sampler2D rings, float u, float width, float slant) {
    float through = 0.0;
    for (int k = 0; k < RING_TAPS; k++) through += exp(-ringDepth(rings, ringPlace(u, width, k)) / slant);
    return through / float(RING_TAPS);
  }
`;
