/**
 * Turns the photo of a nebula, without its stars, into something with depth.
 *
 * The photo says how much light comes from each direction; a small depth map
 * says where along that direction it comes from. The light is split in two:
 *
 *   detail  filaments and rims, on thin curved surfaces ("the relief")
 *   glow    the haze around them, spread through a 3D texture, with the dust
 *
 * Seen from Earth, the parts add up to the photo again. Made once, on the
 * graphics card.
 */

import * as THREE from 'three';

/** An ellipsoid that carries the detail on its near and far side. Lengths in half photo widths. */
export interface ShellShape {
  centre: [number, number, number];
  /** Half axes: right, up and towards Earth, before turning. */
  axes: [number, number, number];
  /** Degrees anticlockwise that the first axis is turned, and that the third leans towards it. */
  turn: number;
  tilt: number;
}

/** What scripts/build-deep-sky-3d.mjs says about a nebula. Lengths in half photo widths. */
export interface GasShape {
  /** Height of the photo as a share of its width. */
  aspect: number;
  /** The cloud reaches this far to either side of its middle, towards and away from Earth. */
  depth: number;
  /** How far folds and filaments stand out from the smooth shape. */
  relief: number;
  /** Where the photo starts to fade out towards its edge, 0 to 1. */
  fade: number;
  /** Whether a second sheet lies behind the first. */
  isDouble: boolean;
  /** Whether the two sheets are the skin of something hollow or filled: the haze stays between them. */
  isShell: boolean;
  shells?: ShellShape[];
  /** For a galaxy: degrees that its disc leans from the plane of the sky, and anticlockwise from "right" to its longest direction. */
  disc?: { lean: number; long: number; nearSide: 1 | -1 };
}

export const DEPTH_TILES = 4; // side by side in the depth map
export const DUST_SCALE = 48; // the volume holds bytes: dust per unit length ÷ this
export const GLOW_SCALE = 6;
const VOLUME_SIZES = { high: [192, 112], low: [128, 72] } as const;
const RELIEF_PX = 512;
const FULL_SCREEN = new THREE.PlaneGeometry(2, 2);

const PASS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const LIGHT = /* glsl */ `
  float light(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/** The depth map's tiles: sheets (front, back, share in front), body (haze, dust, darkness), the gas without dust, the haze. */
export const TILES = /* glsl */ `
  uniform sampler2D uShape;
  uniform float uDepth;
  vec3 tile(float index, vec2 uv) {
    vec2 margin = 0.5 / vec2(textureSize(uShape, 0));
    float share = 1.0 / ${DEPTH_TILES}.0;
    vec2 low = vec2(index * share, 0.0) + margin;
    return texture2D(uShape, clamp(vec2((uv.x + index) * share, uv.y), low, low + vec2(share, 1.0) - 2.0 * margin)).rgb;
  }
  vec3 fromSrgb(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
`;

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) * 2.0 - 1.0;
  }
`;

/** Folds: what is brighter than its surroundings stands out, and nothing is steeper than a real slope. */
const RELIEF_FRAGMENT = /* glsl */ `
  precision highp float;
  ${LIGHT} ${NOISE} ${TILES}
  uniform sampler2D uGas;
  uniform float uAspect;
  uniform float uRelief;
  uniform float uTexels; // photo width
  varying vec2 vUv;

  float folds(float seed) {
    vec2 place = vec2(vUv.x, vUv.y * uAspect) * 2.0;
    float sum = 0.0;
    float finer = light(textureLod(uGas, vUv, 1.5).rgb);
    for (int k = 2; k < 8; k++) {
      float size = exp2(float(k)) * 2.0 / uTexels; // of the structures at this scale
      float coarser = light(textureLod(uGas, vUv, float(k)).rgb);
      float contrast = (finer - coarser) / (finer + coarser + 0.02);
      float height = min(uRelief, size * 1.6);
      sum += height * (clamp(contrast * 2.2, -0.7, 0.9) + 0.35 * noise(place / (size * 7.0) + float(k) * 17.3 + seed));
      finer = coarser;
    }
    return clamp(sum, -uRelief * 2.0, uRelief * 2.0);
  }

  void main() {
    vec3 sheets = tile(0.0, vUv);
    gl_FragColor = vec4((sheets.r * 2.0 - 1.0) * uDepth + folds(0.0), (sheets.g * 2.0 - 1.0) * uDepth - folds(31.0), sheets.b, folds(7.0));
  }
`;

const VOLUME_FRAGMENT = /* glsl */ `
  precision highp float;
  ${LIGHT} ${NOISE} ${TILES}
  uniform sampler2D uGas;
  uniform float uSlice; // -1 (far side) to 1 (towards Earth)
  uniform float uAspect;
  uniform float uRelief;
  uniform float uTexels;
  uniform float uVoxels; // volume width
  uniform float uIsShell;
  varying vec2 vUv;

  // Spread around a middle, not always equally far towards Earth and away from it
  float bell(float z, float middle, float nearer, float farther) {
    float d = (z - middle) / (z > middle ? nearer : farther);
    return exp(-d * d) / ((nearer + farther) * 0.8862269);
  }

  void main() {
    float z = uSlice * uDepth;
    vec3 sheets = tile(0.0, vUv);
    vec3 body = tile(1.0, vUv);
    float front = (sheets.r * 2.0 - 1.0) * uDepth;
    float back = (sheets.g * 2.0 - 1.0) * uDepth;
    float haze = max(0.04, body.r * uDepth);
    vec2 place = vec2(vUv.x, vUv.y * uAspect) * 2.0;

    float outside = uIsShell > 0.5 ? min(haze, 0.05) : haze;
    float glow = mix(bell(z, back, haze, outside), bell(z, front, outside, haze), sheets.b);

    float seen = light(textureLod(uGas, vUv, log2(uTexels / uVoxels)).rgb);
    float clean = light(fromSrgb(tile(2.0, vUv)));
    float dark = clamp(log((clean + 0.003) / (seen + 0.003)), 0.0, 3.2) * body.b;
    // Dark clouds are about as deep as they are wide, and lumpy
    float lumps = 0.5 * noise(place * 6.0 + 3.7) + 0.3 * noise(place * 14.0 + 11.1) + 0.2 * noise(place * 30.0);
    float width = mix(0.03, 0.09, smoothstep(0.2, 2.0, dark));
    float dust = dark * bell(z, (body.g * 2.0 - 1.0) * uDepth + lumps * uRelief, width, width);

    float grain = (hash(gl_FragCoord.xy + uSlice * 91.7) - 0.5) / 255.0;
    gl_FragColor = vec4(dust / ${DUST_SCALE}.0 + (dust > 0.05 ? grain : 0.0), glow / ${GLOW_SCALE}.0 + grain, 0.0, 1.0);
  }
`;

/** How much light reaches Earth through the dust, from the near sheet, the far sheet and the haze. */
const VEIL_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uVolume;
  uniform sampler2D uReliefMap;
  uniform float uDepth;
  varying vec2 vUv;
  void main() {
    int layers = textureSize(uVolume, 0).z;
    float stride = 2.0 * uDepth / float(layers);
    vec4 relief = texture2D(uReliefMap, vUv);
    float clear = 1.0, front = 1.0, back = 1.0, haze = 0.0;
    for (int k = layers - 1; k >= 0; k--) {
      float z = ((float(k) + 0.5) / float(layers) * 2.0 - 1.0) * uDepth;
      vec2 here = texture(uVolume, vec3(vUv, (float(k) + 0.5) / float(layers))).rg * vec2(${DUST_SCALE}.0, ${GLOW_SCALE}.0);
      haze += here.g * stride * clear;
      clear *= exp(-here.r * stride);
      if (z > relief.r) front = clear;
      if (z > relief.g) back = clear;
    }
    gl_FragColor = vec4(front, back, haze, clear);
  }
`;

export interface GasVolume {
  /** Dust and glow per unit length, scaled to bytes. */
  volume: THREE.WebGL3DRenderTarget;
  /** Depth of the near and far sheet, share of light in the near one, folds for shells. */
  relief: THREE.WebGLRenderTarget;
  veil: THREE.WebGLRenderTarget;
  dispose: () => void;
}

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: PASS_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });

function draw(gl: THREE.WebGLRenderer, material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | THREE.WebGL3DRenderTarget, layer = 0): void {
  const mesh = new THREE.Mesh(FULL_SCREEN, material);
  mesh.frustumCulled = false;
  gl.setRenderTarget(target, layer);
  gl.render(mesh, new THREE.Camera());
}

export function createGasVolume(gl: THREE.WebGLRenderer, gas: THREE.Texture, shape: THREE.Texture, form: GasShape, quality: keyof typeof VOLUME_SIZES): GasVolume {
  const [longest, layers] = VOLUME_SIZES[quality];
  const width = Math.round(longest / Math.max(1, form.aspect));
  const height = Math.round(width * form.aspect);
  const volume = new THREE.WebGL3DRenderTarget(width, height, layers, { depthBuffer: false });
  volume.texture.minFilter = volume.texture.magFilter = THREE.LinearFilter;
  volume.texture.generateMipmaps = false;
  const smooth = { type: THREE.HalfFloatType, depthBuffer: false };
  const relief = new THREE.WebGLRenderTarget(RELIEF_PX, RELIEF_PX, smooth);
  const veil = new THREE.WebGLRenderTarget(width, height, smooth);

  const shared = {
    uGas: { value: gas }, uShape: { value: shape }, uDepth: { value: form.depth }, uAspect: { value: form.aspect },
    uRelief: { value: form.relief }, uTexels: { value: (gas.image as { width: number }).width },
  };
  const carve = pass(RELIEF_FRAGMENT, shared);
  const spread = pass(VOLUME_FRAGMENT, { ...shared, uSlice: { value: 0 }, uVoxels: { value: width }, uIsShell: { value: form.isShell ? 1 : 0 } });
  const shine = pass(VEIL_FRAGMENT, { uVolume: { value: volume.texture }, uReliefMap: { value: relief.texture }, uDepth: { value: form.depth } });

  const before = { target: gl.getRenderTarget(), toneMapping: gl.toneMapping };
  gl.toneMapping = THREE.NoToneMapping;
  draw(gl, carve, relief);
  for (let layer = 0; layer < layers; layer++) {
    spread.uniforms.uSlice.value = ((layer + 0.5) / layers) * 2 - 1;
    draw(gl, spread, volume, layer);
  }
  draw(gl, shine, veil);
  gl.setRenderTarget(before.target);
  gl.toneMapping = before.toneMapping;
  [carve, spread, shine].forEach(material => material.dispose());
  return { volume, relief, veil, dispose: () => [volume, relief, veil].forEach(target => target.dispose()) };
}
