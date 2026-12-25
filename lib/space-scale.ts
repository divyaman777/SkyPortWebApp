/**
 * space-scale.ts
 *
 * How far from Earth's centre things are drawn. Two scales exist:
 *   compressed  every orbit fits one view (LEO 2.3-3.5, GEO 4.5, Moon 20)
 *   true        real proportions (1 unit = 3185.5 km, so the Moon is at ~121)
 * and the scene can animate between them. Every radius in the scene, on the
 * CPU and in shaders, comes from SCALE_STOPS below.
 */

export const EARTH_RADIUS_KM = 6371;
export const EARTH_RADIUS = 2; // scene units
export const UNITS_PER_KM = EARTH_RADIUS / EARTH_RADIUS_KM;
export const MOON_RADIUS_KM = 1737.4;
export const MOON_RADIUS = MOON_RADIUS_KM * UNITS_PER_KM;

export const LEO_MAX_ALT_KM = 2000;
export const GPS_ALT_KM = 20200;
export const GEO_ALT_KM = 35786;
const MOON_MEAN_ALT_KM = 384400 - EARTH_RADIUS_KM;

/** Compressed scale: [altitude km, scene radius], linear in between. */
const SCALE_STOPS: readonly (readonly [number, number])[] = [
  [0, EARTH_RADIUS],
  [160, 2.3],
  [LEO_MAX_ALT_KM, 3.5],
  [GEO_ALT_KM, 4.5],
  [MOON_MEAN_ALT_KM, 20],
];

/** Anything far beyond the Moon (JWST) is parked just outside its orbit. */
const COMPRESSED_LIMIT = 26;

export function compressedRadius(distanceKm: number): number {
  const altitude = distanceKm - EARTH_RADIUS_KM;
  let i = 1;
  while (i < SCALE_STOPS.length - 1 && altitude > SCALE_STOPS[i][0]) i++;
  const [altA, radiusA] = SCALE_STOPS[i - 1];
  const [altB, radiusB] = SCALE_STOPS[i];
  const radius = radiusA + ((altitude - altA) / (altB - altA)) * (radiusB - radiusA);
  return Math.min(COMPRESSED_LIMIT, radius);
}

export function sceneRadius(distanceKm: number, blend = getScaleBlend()): number {
  const compressed = compressedRadius(distanceKm);
  return compressed + (distanceKm * UNITS_PER_KM - compressed) * blend;
}

/** The same mapping for vertex shaders, generated so the two cannot diverge. */
export const SCALE_GLSL = /* glsl */ `
  float sceneRadius(float distanceKm, float blend) {
    float altitude = distanceKm - ${EARTH_RADIUS_KM.toFixed(1)};
    float compressed = ${SCALE_STOPS[0][1].toFixed(4)};
    ${SCALE_STOPS.slice(1).map(([alt, radius], i) => {
      const [altA, radiusA] = SCALE_STOPS[i];
      const isLast = i === SCALE_STOPS.length - 2;
      const t = `(altitude - ${altA.toFixed(1)}) / ${(alt - altA).toFixed(1)}`;
      const clamped = isLast ? `max(${t}, 0.0)` : `clamp(${t}, 0.0, 1.0)`;
      return `compressed += ${(radius - radiusA).toFixed(4)} * ${clamped};`;
    }).join('\n    ')}
    compressed = min(compressed, ${COMPRESSED_LIMIT.toFixed(1)});
    return mix(compressed, distanceKm * ${UNITS_PER_KM.toPrecision(9)}, blend);
  }
`;

// ─── Animated blend between the two scales ───────────────────

const TRANSITION_SECONDS = 1.6;
let target = 0;
let progress = 0;

export function setTrueScale(enabled: boolean, immediate = false): void {
  target = enabled ? 1 : 0;
  if (immediate) progress = target;
}

/** Called once per frame. */
export function advanceScale(deltaSeconds: number): void {
  const step = deltaSeconds / TRANSITION_SECONDS;
  progress = target > progress
    ? Math.min(target, progress + step)
    : Math.max(target, progress - step);
}

/** 0 = compressed, 1 = true scale. */
export function getScaleBlend(): number {
  return progress * progress * (3 - 2 * progress);
}
