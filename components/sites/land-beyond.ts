/**
 * land-beyond.ts
 *
 * Where a camera flies over a place, it sees the coarse land beyond the
 * place's own ground from above. One sharper photo lies on both: the wide
 * ground melts into it before it ends, so that no border shows.
 */

import * as THREE from 'three';

/** Files in the public folder, the second one white where there is water, and metres across. The place is in their middle. */
export interface BeyondPhoto { photo: string; water: string; size: number }

export const createBeyond = (size: number) => ({
  uBeyond: { value: null as THREE.Texture | null },
  uBeyondWater: { value: null as THREE.Texture | null },
  uBeyondSize: { value: size },
  uHasBeyond: { value: 0 },
});
/** Shared by both grounds. */
export type Beyond = ReturnType<typeof createBeyond>;

export function showBeyond(beyond: Beyond, photo: THREE.Texture, water: THREE.Texture): void {
  beyond.uBeyond.value = photo;
  beyond.uBeyondWater.value = water;
  beyond.uHasBeyond.value = 1;
}

/** Needs the define KNOWS_WATER. */
export const BEYOND_VARIABLES = /* glsl */ `
  uniform sampler2D uBeyond, uBeyondWater;
  uniform float uBeyondSize, uHasBeyond;
  vec2 knownWater; // how wet, and how sure that is
  /** Lays the photo over the colour. */
  void addBeyond(float share, inout vec3 colour) {
    vec2 spot = vGround.xz / uBeyondSize * vec2(1.0, -1.0) + 0.5;
    vec2 off = abs(spot - 0.5) * 2.0;
    float isThere = (1.0 - smoothstep(0.7, 0.98, max(off.x, off.y))) * uHasBeyond;
    colour = mix(colour, texture2D(uBeyond, spot).rgb, share * isThere);
    knownWater = vec2(texture2D(uBeyondWater, spot).r, isThere);
  }`;
