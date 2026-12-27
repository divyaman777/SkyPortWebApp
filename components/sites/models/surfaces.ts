/**
 * surfaces.ts
 *
 * What antennas and domes are made of: painted steel, galvanised steel,
 * concrete, ribbed cladding, reflector panels, wire mesh and glass. Grain, dirt
 * and wear come from one small tiling texture that is computed here; seams are
 * drawn by the shader from real panel sizes, so they stay sharp at any distance.
 */

import * as THREE from 'three';

/** A material and the colour of one part made of it. Parts of one material share a draw call. */
export interface Surface {
  material: THREE.Material;
  color: THREE.Color;
}

// ─── The tiling texture ──────────────────────────────────────

const TILE = 256;
const SEED = 20011;

/** Smooth noise that repeats after one tile. */
function tilingNoise(cells: number, random: () => number): Float32Array {
  const lattice = Float32Array.from({ length: cells * cells }, random);
  const out = new Float32Array(TILE * TILE);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < TILE; y++) {
    const [row, fy] = [Math.floor((y * cells) / TILE), smooth(((y * cells) / TILE) % 1)];
    for (let x = 0; x < TILE; x++) {
      const [column, fx] = [Math.floor((x * cells) / TILE), smooth(((x * cells) / TILE) % 1)];
      const at = (i: number, j: number) => lattice[((row + j) % cells) * cells + ((column + i) % cells)];
      out[y * TILE + x] = (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
    }
  }
  return out;
}

const layered = (octaves: readonly (readonly [cells: number, weight: number])[], random: () => number): Float32Array => {
  const out = new Float32Array(TILE * TILE);
  for (const [cells, weight] of octaves) tilingNoise(cells, random).forEach((v, i) => { out[i] += v * weight; });
  return out;
};

/** Red and green: slope of the grain. Blue: its height. Alpha: broad stains. */
function grainTexture(): THREE.DataTexture {
  let seed = SEED;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = layered([[16, 0.3], [32, 0.3], [64, 0.25], [128, 0.15]], random);
  const stains = layered([[4, 0.4], [8, 0.3], [16, 0.2], [32, 0.1]], random);
  const data = new Uint8Array(TILE * TILE * 4);
  const at = (x: number, y: number) => grain[((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)];
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const i = y * TILE + x;
      data.set([byte(0.5 + (at(x - 1, y) - at(x + 1, y)) * 2), byte(0.5 + (at(x, y - 1) - at(x, y + 1)) * 2), byte(grain[i]), byte((stains[i] - 0.5) * 1.7 + 0.5)], i * 4);
    }
  }
  const texture = new THREE.DataTexture(data, TILE, TILE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
let sharedGrain: THREE.DataTexture | null = null;

// ─── The shader ──────────────────────────────────────────────

export interface Wear {
  /** Metres covered by one tile of the fine grain. */
  grain?: number;
  bump?: number;
  /** How much stains and rain streaks darken it, 0 to 1. */
  dirt?: number;
}

/** Sheets of cladding in metres of the surface's own coordinates. */
interface SheetPattern { kind: 'sheets'; width: number; height: number; seam: number; rib: number; ribDepth: number; isStaggered: boolean }
/** Reflector panels: rings of them, each with its own count. */
interface RingPattern { kind: 'rings'; edges: number[]; counts: number[]; seam: number }
/** Woven wire: how much of the sky it covers. */
interface MeshPattern { kind: 'mesh'; coverage: number }
/** Three-cornered panels, each with its corners at (0, 0), (1, 0) and (0, 1). */
interface TrianglePattern { kind: 'triangles'; height: number; seam: number }
type Pattern = SheetPattern | RingPattern | MeshPattern | TrianglePattern | { kind: 'plain' };

const MAX_RINGS = 48;

const VERTEX_HEAD = /* glsl */ `
  attribute float shade;
  varying float vShade;
  varying vec3 vOwn;
  varying vec3 vOwnNormal;
  varying vec2 vMetres;`;
const VERTEX_BODY = /* glsl */ `
  vShade = shade;
  vOwn = position;
  vOwnNormal = normal;
  vMetres = uv;`;

const FRAGMENT_HEAD = /* glsl */ `
  uniform sampler2D uGrain;
  uniform vec3 uWear; // metres per tile, bump, dirt
  uniform vec4 uSheet; // width, height, seam, rib
  uniform float uRibDepth;
  #ifdef PATTERN_RINGS
    uniform vec2 uRings[RING_COUNT]; // outer edge, count
  #endif
  uniform float uSeam;
  uniform float uPanelHeight;
  uniform float uCoverage;
  varying float vShade;
  varying vec3 vOwn;
  varying vec3 vOwnNormal;
  varying vec2 vMetres;

  float panelRandom(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  /** Share of this pixel that a line covers: never thinner than a pixel, but fainter instead. */
  float line(float distance, float width, float pixel) {
    return (1.0 - smoothstep(width * 0.5, width * 0.5 + pixel, distance)) * min(1.0, width / pixel + 0.15);
  }
  float toNearest(float x, float period) { return abs(fract(x / period - 0.5) - 0.5) * period; }

  /** The side of a box around the thing that this point faces most. */
  vec2 facingPlane(vec3 p, vec3 n) {
    vec3 a = abs(n);
    return a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
  }`;

/** Sets `tint`, `rough` and `slope` (x, y in the surface's own directions) before lighting. */
const FRAGMENT_LOOK = /* glsl */ `
  vec3 ownNormal = normalize(vOwnNormal);
  vec2 plane = facingPlane(vOwn, ownNormal);
  vec4 fine = texture2D(uGrain, plane / uWear.x);
  vec4 broad = texture2D(uGrain, plane / (uWear.x * 9.3) + 0.37);
  float steep = 1.0 - abs(ownNormal.y);
  float streak = texture2D(uGrain, vec2(plane.x / (uWear.x * 0.9), plane.y / (uWear.x * 14.0))).b;
  float tint = 1.0 + (fine.b - 0.5) * 0.1 * uWear.z;
  tint *= 1.0 - uWear.z * (0.3 * smoothstep(0.5, 0.95, broad.a) + 0.28 * steep * smoothstep(0.52, 0.8, streak));
  float rough = (fine.b - 0.5) * 0.22 + (broad.a - 0.5) * 0.16;
  vec2 slope = (fine.rg - 0.5) * uWear.y;
  #ifdef PATTERN_SHEETS
  {
    vec2 pixel = max(fwidth(vMetres), vec2(1e-5));
    float row = floor(vMetres.y / uSheet.y);
    float across = vMetres.x + SHEET_STAGGER * mod(row, 2.0) * uSheet.x * 0.5;
    float seams = max(line(toNearest(across, uSheet.x), uSheet.z, pixel.x), line(toNearest(vMetres.y, uSheet.y), uSheet.z, pixel.y));
    float own = panelRandom(vec2(floor(across / uSheet.x), row));
    tint *= (0.955 + 0.09 * own) * (1.0 - 0.5 * seams);
    rough += (own - 0.5) * 0.1 + seams * 0.2;
    slope += (vec2(own, fract(own * 7.0)) - 0.5) * 0.012;
    if (uSheet.w > 0.0) {
      float seen = 1.0 - smoothstep(0.25, 0.6, pixel.x / uSheet.w);
      float wave = vMetres.x / uSheet.w * 6.2831853;
      slope.x += clamp(sin(wave) * 1.7, -1.0, 1.0) * uRibDepth * seen;
      tint *= 1.0 - 0.13 * smoothstep(0.2, 1.0, -cos(wave)) * seen;
    }
  }
  #endif
  #ifdef PATTERN_RINGS
  {
    float radius = vMetres.x;
    float inner = 0.0;
    float outer = uRings[0].x;
    float count = uRings[0].y;
    float index = 0.0;
    for (int k = 1; k < RING_COUNT; k++) {
      if (radius < outer) break;
      inner = outer;
      outer = uRings[k].x;
      count = uRings[k].y;
      index = float(k);
    }
    float around = 6.2831853 * radius / count;
    float place = vMetres.y * count;
    vec2 pixel = max(fwidth(vMetres), vec2(1e-6));
    float seams = max(line(min(radius - inner, outer - radius), uSeam, pixel.x), line(abs(fract(place - 0.5) - 0.5) * around, uSeam, max(pixel.y * 6.2831853 * radius, 1e-5)));
    float own = panelRandom(vec2(index, floor(place)));
    tint *= (0.965 + 0.07 * own) * (1.0 - 0.6 * seams);
    rough += (own - 0.5) * 0.12 + seams * 0.2;
    slope += (vec2(own, fract(own * 7.0)) - 0.5) * 0.014;
  }
  #endif
  #ifdef PATTERN_TRIANGLES
  {
    vec3 corners = vec3(vMetres, 1.0 - vMetres.x - vMetres.y);
    float edge = min(corners.x, min(corners.y, corners.z)) * uPanelHeight;
    float seams = line(edge, uSeam, max(fwidth(edge), 1e-4));
    tint *= 1.0 - 0.55 * seams;
    rough += seams * 0.2;
  }
  #endif
  diffuseColor.rgb *= tint;
  #ifdef PATTERN_MESH
    // Seen at a slant, the wires close up
    diffuseColor.a *= min(1.0, 1.0 - (1.0 - uCoverage) * (1.0 - min(1.0, uCoverage / max(0.08, abs(dot(normalize(vViewPosition), normalize(vNormal)))))));
  #endif`;

const FRAGMENT_NORMAL = /* glsl */ `
  {
    vec3 px = dFdx(-vViewPosition);
    vec3 py = dFdy(-vViewPosition);
    #if defined(PATTERN_SHEETS) || defined(PATTERN_RINGS)
      vec2 along = vMetres;
    #else
      vec2 along = plane;
    #endif
    vec2 dx = dFdx(along);
    vec2 dy = dFdy(along);
    vec3 qx = cross(py, normal);
    vec3 qy = cross(normal, px);
    vec3 t = qx * dx.x + qy * dy.x;
    vec3 b = qx * dx.y + qy * dy.y;
    float size = max(dot(t, t), dot(b, b));
    if (size > 0.0) normal = normalize(normal - (normalize(t + 1e-20) * slope.x + normalize(b + 1e-20) * slope.y));
  }`;

/** Little of the sky reaches the inside of a framework. */
const FRAGMENT_SHADE = /* glsl */ `
  {
    float open = 1.0 - vShade;
    reflectedLight.indirectDiffuse *= open;
    reflectedLight.indirectSpecular *= open * open;
    reflectedLight.directDiffuse *= mix(1.0, open, 0.25);
  }`;

/** Adds grain, wear, seams and baked shade to a standard material. */
export function weathered(material: THREE.MeshStandardMaterial, { grain = 1.6, bump = 0.06, dirt = 0.5 }: Wear, pattern: Pattern = { kind: 'plain' }): THREE.MeshStandardMaterial {
  const sheet = pattern.kind === 'sheets' ? pattern : null;
  const uniforms: Record<string, THREE.IUniform> = {
    uGrain: { value: sharedGrain ??= grainTexture() },
    uWear: { value: new THREE.Vector3(grain, bump, dirt) },
    uSheet: { value: new THREE.Vector4(sheet?.width ?? 1, sheet?.height ?? 1, sheet?.seam ?? 0, sheet?.rib ?? 0) },
    uRibDepth: { value: sheet?.ribDepth ?? 0 },
    uRings: { value: pattern.kind === 'rings' ? pattern.edges.map((edge, k) => new THREE.Vector2(edge, pattern.counts[k])) : [] },
    uSeam: { value: pattern.kind === 'rings' || pattern.kind === 'triangles' ? pattern.seam : 0 },
    uPanelHeight: { value: pattern.kind === 'triangles' ? pattern.height : 1 },
    uCoverage: { value: pattern.kind === 'mesh' ? pattern.coverage : 1 },
  };
  if (pattern.kind !== 'plain') material.defines = { ...material.defines, [`PATTERN_${pattern.kind.toUpperCase()}`]: '' };
  if (sheet) material.defines!.SHEET_STAGGER = sheet.isStaggered ? '1.0' : '0.0';
  if (pattern.kind === 'rings') material.defines!.RING_COUNT = pattern.edges.length;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_LOOK}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + rough, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAGMENT_NORMAL}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${FRAGMENT_SHADE}`);
  };
  material.customProgramCacheKey = () => 'weathered';
  return material;
}

// ─── The materials ───────────────────────────────────────────

const materials = new Map<string, THREE.Material>();
/** One shared material per look. They live as long as the page: there are only a few dozen. */
function shared(key: string, create: () => THREE.Material): THREE.Material {
  let material = materials.get(key);
  if (!material) materials.set(key, material = create());
  return material;
}

const standard = (settings: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...settings });
const of = (material: THREE.Material, color: THREE.ColorRepresentation): Surface => ({ material, color: new THREE.Color(color) });

/** Painted steel. */
export const painted = (color: THREE.ColorRepresentation): Surface =>
  of(shared('paint', () => weathered(standard({ roughness: 0.5 }), { grain: 1.8, bump: 0.05, dirt: 0.5 })), color);
/** Bare or galvanised steel and aluminium. */
export const metal = (color: THREE.ColorRepresentation): Surface =>
  of(shared('metal', () => weathered(standard({ roughness: 0.46, metalness: 0.72 }), { grain: 0.7, bump: 0.12, dirt: 0.5 })), color);
/** Concrete, asphalt, rubber and everything else without a shine. */
export const matt = (color: THREE.ColorRepresentation): Surface =>
  of(shared('matt', () => weathered(standard({ roughness: 0.93 }), { grain: 2.6, bump: 0.22, dirt: 0.8 })), color);
export const glass = (color: THREE.ColorRepresentation = '#1b2830'): Surface =>
  of(shared('glass', () => weathered(standard({ roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 }), { grain: 5, bump: 0.01, dirt: 0.15 })), color);

export interface Sheets {
  /** Size of one sheet, metres. */
  width: number;
  height: number;
  seam?: number;
  /** Distance between the ribs of profiled cladding; none when absent. */
  rib?: number;
  ribDepth?: number;
  isStaggered?: boolean;
  metalness?: number;
  roughness?: number;
  dirt?: number;
}

/** Walls and domes covered with sheets. Geometry must carry metres as its texture coordinates. */
export function sheeted(color: THREE.ColorRepresentation, sheets: Sheets): Surface {
  const { width, height, seam = 0.025, rib = 0, ribDepth = 0.5, isStaggered = false, metalness = 0, roughness = 0.5, dirt = 0.5 } = sheets;
  const material = shared(`sheets ${[width, height, seam, rib, ribDepth, isStaggered, metalness, roughness, dirt]}`, () =>
    weathered(standard({ roughness, metalness }), { grain: 2.2, bump: 0.05, dirt }, { kind: 'sheets', width, height, seam, rib, ribDepth, isStaggered }));
  return of(material, color);
}

export interface PanelRings {
  /** Outer radius of each ring of panels, from the middle outwards, metres. */
  edges: number[];
  /** Panels in each ring. */
  counts: number[];
  seam?: number;
  metalness?: number;
  roughness?: number;
}

/** The mirror of a radio telescope. Its texture coordinates are [radius, turn]. */
export function reflectorPanels(color: THREE.ColorRepresentation, { edges, counts, seam = 0.02, metalness = 0, roughness = 0.42 }: PanelRings): Surface {
  if (edges.length > MAX_RINGS) throw new Error(`A reflector can have at most ${MAX_RINGS} rings of panels`);
  const material = shared(`rings ${edges}/${counts}/${[seam, metalness, roughness]}`, () =>
    weathered(standard({ roughness, metalness }), { grain: 2.4, bump: 0.03, dirt: 0.25 }, { kind: 'rings', edges, counts, seam }));
  return of(material, color);
}

/** Perforated sheet metal in triangles `height` metres tall; texture coordinates run from corner to corner. */
export const trianglePanels = (color: THREE.ColorRepresentation, height: number, seam: number): Surface =>
  of(shared(`triangles ${[height, seam]}`, () => weathered(standard({ roughness: 0.5, metalness: 0.3 }), { grain: 9, bump: 0.02, dirt: 0.35 }, { kind: 'triangles', height, seam })), color);

/** Wire of `wire` metres woven `spacing` metres apart: far away it is a haze, at a slant a wall. */
export function wireMesh(color: THREE.ColorRepresentation, wire: number, spacing: number): Surface {
  const coverage = wire / spacing;
  return of(shared(`mesh ${coverage}`, () => {
    const material = weathered(standard({ roughness: 0.45, metalness: 0.7, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { grain: 1, bump: 0, dirt: 0.2 }, { kind: 'mesh', coverage });
    return material;
  }), color);
}

export const WHITE = painted('#eceeed');
export const OFF_WHITE = painted('#dcdeda');
export const LIGHT_GREY = painted('#b9bebf');
export const DARK_GREY = painted('#4b5053');
export const BLACK = painted('#1c1e20');
export const SAFETY_RED = painted('#8e2a22');
export const GALVANISED = metal('#a9afb2');
export const RAIL_STEEL = metal('#6f7376');
export const CONCRETE = matt('#b7b2a6');
export const GLASS = glass();
