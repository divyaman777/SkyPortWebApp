/**
 * What spacecraft are made of. The models only say "foil here, solar cells
 * there"; this gives each surface its shine and its fine detail: crinkles,
 * cell grids and stains, drawn in metres so they are the right size.
 */

import * as THREE from 'three';

/** Shared by a spacecraft's materials: how much of the Sun it can see. */
export interface SunlitUniform {
  /** 0 = in Earth's shadow, 1 = in full sunlight. */
  value: number;
}

export interface SurfaceContext {
  sunlit: SunlitUniform;
  /** The spacecraft's longest side, metres. */
  metres: number;
  /** Seen from afar: skip detail nobody could see. */
  isLite: boolean;
}

type Detail = 'crinkle' | 'cells' | 'stains' | null;

const SURFACES: Record<string, { roughness: number; metalness: number; detail: Detail; reflection?: number }> = {
  foil: { roughness: 0.34, metalness: 0.7, detail: 'crinkle', reflection: 1.4 },
  cells: { roughness: 0.2, metalness: 0.45, detail: 'cells', reflection: 1.3 },
  mirror: { roughness: 0.05, metalness: 1, detail: null, reflection: 1.8 },
  metal: { roughness: 0.36, metalness: 0.8, detail: 'stains', reflection: 1.3 },
  paint: { roughness: 0.62, metalness: 0.05, detail: 'stains' },
  plain: { roughness: 0.5, metalness: 0.3, detail: null },
};

// ─── Detail texture ──────────────────────────────────────────
const TEXTURE_SIZE = 256;

/** Repeatable pseudo-random number in 0..1. */
const hash = (x: number, y: number, seed: number): number => {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * Add bulges that meet in creases: each pixel's distance to the nearest of
 * some scattered points. Tiles.
 */
function addBulges(heights: Float32Array, cells: number, amount: number): void {
  const points = Float32Array.from({ length: cells * cells * 2 }, (_, i) => hash(i >> 1, i & 1, cells));
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    const v = (y / TEXTURE_SIZE) * cells;
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const u = (x / TEXTURE_SIZE) * cells;
      let nearest = Infinity;
      for (let cy = Math.floor(v) - 1; cy <= v + 1; cy++) {
        for (let cx = Math.floor(u) - 1; cx <= u + 1; cx++) {
          const point = (((cy + cells) % cells) * cells + ((cx + cells) % cells)) * 2;
          const [dx, dy] = [cx + points[point] - u, cy + points[point + 1] - v];
          nearest = Math.min(nearest, dx * dx + dy * dy);
        }
      }
      heights[y * TEXTURE_SIZE + x] += (Math.sqrt(nearest) / cells) * amount;
    }
  }
}

/** Heights of crumpled foil: large folds with ever finer creases on them. */
function crumple(): Float32Array {
  const heights = new Float32Array(TEXTURE_SIZE * TEXTURE_SIZE);
  addBulges(heights, 5, 0.5);
  addBulges(heights, 11, 0.45);
  addBulges(heights, 27, 0.4);
  addBulges(heights, 61, 0.3);
  return heights;
}

/** Smooth tiling noise, 0..1. */
function stain(u: number, v: number, cells: number, seed: number): number {
  const [x, y] = [u * cells, v * cells];
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const at = (dx: number, dy: number) => hash((x0 + dx) % cells, (y0 + dy) % cells, seed);
  const row = (dy: number) => THREE.MathUtils.lerp(at(0, dy), at(1, dy), ease(x - x0));
  return THREE.MathUtils.lerp(row(0), row(1), ease(y - y0));
}

let detailTexture: THREE.DataTexture | null = null;

/** Red and green: how foil tilts. Blue: stains. */
function getDetailTexture(): THREE.DataTexture {
  if (detailTexture) return detailTexture;
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  const heights = crumple();
  const heightAt = (x: number, y: number) => heights[(y % TEXTURE_SIZE) * TEXTURE_SIZE + (x % TEXTURE_SIZE)];
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const [u, v] = [x / TEXTURE_SIZE, y / TEXTURE_SIZE];
      const slope = (dx: number, dy: number) => THREE.MathUtils.clamp((heightAt(x + dx, y + dy) - heightAt(x, y)) * TEXTURE_SIZE, -1, 1);
      const i = (y * TEXTURE_SIZE + x) * 4;
      data[i] = 127.5 + 127 * slope(1, 0);
      data[i + 1] = 127.5 + 127 * slope(0, 1);
      data[i + 2] = 255 * (stain(u, v, 5, 20) * 0.5 + stain(u, v, 13, 21) * 0.3 + stain(u, v, 37, 22) * 0.2);
      data[i + 3] = 255;
    }
  }
  detailTexture = new THREE.DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE);
  detailTexture.wrapS = detailTexture.wrapT = THREE.RepeatWrapping;
  detailTexture.magFilter = THREE.LinearFilter;
  detailTexture.minFilter = THREE.LinearMipmapLinearFilter;
  detailTexture.generateMipmaps = true;
  detailTexture.anisotropy = 8;
  detailTexture.needsUpdate = true;
  return detailTexture;
}

// ─── Shaders ─────────────────────────────────────────────────
const VERTEX_HEAD = 'varying vec3 vDetailPosition;\nvarying vec3 vDetailNormal;\n';
const VERTEX_BODY = '#include <begin_vertex>\nvDetailPosition = position;\nvDetailNormal = normal;';

const FRAGMENT_HEAD = `
  uniform sampler2D uDetail;
  uniform float uGrain;
  varying vec3 vDetailPosition;
  varying vec3 vDetailNormal;

  // The texture seen along each axis, blended by which way the surface faces
  vec3 facingWeights() {
    vec3 w = pow(abs(normalize(vDetailNormal)), vec3(4.0));
    return w / (w.x + w.y + w.z);
  }
`;

const CRINKLE_HEAD = `
  uniform mat3 normalMatrix;
  vec3 crinkle() {
    vec3 p = vDetailPosition / uGrain;
    vec3 w = facingWeights();
    vec2 x = texture2D(uDetail, p.zy).rg * 2.0 - 1.0;
    vec2 y = texture2D(uDetail, p.xz + 0.37).rg * 2.0 - 1.0;
    vec2 z = texture2D(uDetail, p.xy + 0.71).rg * 2.0 - 1.0;
    return vec3(0.0, x.y, x.x) * w.x + vec3(y.x, 0.0, y.y) * w.y + vec3(z.x, z.y, 0.0) * w.z;
  }
`;
const CRINKLE_NORMAL = `#include <normal_fragment_maps>
  vec3 tilt = crinkle();
  normal = normalize(normal + normalize(normalMatrix * tilt + 1e-6) * length(tilt) * 0.42);`;

const CELLS_HEAD = `
  float cellHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // Lines between cells of a given size; they fade out before they would flicker
  float seams(vec2 p, float width) {
    vec2 blur = fwidth(p);
    vec2 edge = 0.5 - abs(fract(p) - 0.5);
    vec2 line = 1.0 - smoothstep(vec2(width), vec2(width) + blur, edge);
    return max(line.x, line.y) * (1.0 - smoothstep(0.25, 0.8, max(blur.x, blur.y)));
  }
`;
const CELLS_COLOUR = `#include <color_fragment>
  vec3 facing = abs(vDetailNormal);
  vec2 sheet = facing.y > max(facing.x, facing.z) ? vDetailPosition.xz
    : facing.x > facing.z ? vDetailPosition.zy : vDetailPosition.xy;
  vec2 cell = sheet / (uGrain * vec2(0.5, 1.0));
  diffuseColor.rgb *= mix(1.0, 0.88 + 0.24 * cellHash(floor(cell)), 1.0 - smoothstep(0.4, 1.2, max(fwidth(cell.x), fwidth(cell.y))));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.31, 0.34), 0.35 * seams(cell, 0.014));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.44), 0.5 * seams(cell / vec2(12.0, 8.0), 0.006));`;

const STAINS_COLOUR = `#include <color_fragment>
  vec3 place = vDetailPosition / uGrain;
  vec3 share = facingWeights();
  float stains = texture2D(uDetail, place.zy).b * share.x + texture2D(uDetail, place.xz).b * share.y + texture2D(uDetail, place.xy).b * share.z;
  diffuseColor.rgb *= 0.8 + 0.32 * stains;`;

/** Real foil and cells stay the same size; only tiny satellites need finer ones. */
function grainSize(detail: Detail, metres: number): number {
  if (detail === 'cells') return THREE.MathUtils.clamp(metres * 0.012, 0.02, 0.16);
  if (detail === 'crinkle') return THREE.MathUtils.clamp(metres * 0.12, 0.05, 1.6);
  return THREE.MathUtils.clamp(metres * 0.2, 0.1, 5);
}

function addDetail(shader: THREE.WebGLProgramParametersWithUniforms, detail: Exclude<Detail, null>, metres: number): void {
  shader.uniforms.uDetail = { value: getDetailTexture() };
  shader.uniforms.uGrain = { value: grainSize(detail, metres) };
  shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_BODY);
  const extra = { crinkle: CRINKLE_HEAD, cells: CELLS_HEAD, stains: '' }[detail];
  shader.fragmentShader = FRAGMENT_HEAD + extra + shader.fragmentShader;
  shader.fragmentShader = detail === 'crinkle'
    ? shader.fragmentShader.replace('#include <normal_fragment_maps>', CRINKLE_NORMAL)
    : shader.fragmentShader.replace('#include <color_fragment>', detail === 'cells' ? CELLS_COLOUR : STAINS_COLOUR);
}

/** Direct sunlight only reaches the craft outside Earth's shadow. */
function followSun(shader: THREE.WebGLProgramParametersWithUniforms, sunlit: SunlitUniform): void {
  shader.uniforms.uSunlit = sunlit;
  shader.fragmentShader = `uniform float uSunlit;\n${shader.fragmentShader}`.replace(
    '#include <lights_fragment_begin>',
    `#include <lights_fragment_begin>
    reflectedLight.directDiffuse *= uSunlit;
    reflectedLight.directSpecular *= uSunlit;`,
  );
}

/** Build the material for a surface named in a model file. */
export function createSurface(source: THREE.MeshStandardMaterial, { sunlit, metres, isLite }: SurfaceContext): THREE.MeshStandardMaterial {
  const surface = SURFACES[source.name];
  // Not one of ours: NASA's own textures
  const material = surface
    ? new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: surface.roughness,
        metalness: surface.metalness,
        envMapIntensity: surface.reflection ?? 1,
      })
    : source.clone();
  const detail = isLite ? null : surface?.detail ?? null;
  material.onBeforeCompile = shader => {
    if (detail) addDetail(shader, detail, metres);
    followSun(shader, sunlit);
  };
  material.customProgramCacheKey = () => `spacecraft-${detail}`;
  return material;
}
