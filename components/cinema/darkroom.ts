/**
 * darkroom.ts
 *
 * Turns the light of a scene into a finished film frame, as a camera and a lab
 * would: the scene is drawn with its full range of brightness, very bright spots
 * spill a little of their light around them, and then the exposure, the film's
 * curve, its colours, the fall-off towards the corners and the grain follow.
 */

import * as THREE from 'three';

export interface Look {
  exposure: number;
  /** Above 1, light and dark move apart around a middle grey. */
  contrast: number;
  /** How much of the light spreads in the lens. */
  bloom: number;
  /** Added to the dark parts and multiplied onto the light parts. */
  shadows: [number, number, number];
  lights: [number, number, number];
  saturation: number;
  vignette: number;
  /** How much darker the foot of the picture is, where the small words stand. */
  foot: number;
  grain: number;
}

export const FILM: Look = {
  exposure: 1, contrast: 1, bloom: 0.12, shadows: [0.0006, 0.0012, 0.0032], lights: [1.02, 1, 0.97], saturation: 1.08, vignette: 0.3, foot: 0.35, grain: 0.022,
};

const LEVELS = 7;
const SAMPLES = 4;

const PASS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Thirteen samples in place of four, or small bright spots would flicker in a film. */
const SHRINK = /* glsl */ `
  uniform sampler2D uFrom;
  uniform vec2 uPixel;
  uniform float uIsFirst;
  varying vec2 vUv;
  vec3 at(float x, float y) {
    vec3 light = min(texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb, vec3(60.0));
    return light;
  }
  vec3 box(vec3 a, vec3 b, vec3 c, vec3 d) {
    // The first time, one very bright pixel may not outweigh its neighbours
    vec4 weight = uIsFirst > 0.5 ? 1.0 / (1.0 + vec4(max(a.r, a.g), max(b.r, b.g), max(c.r, c.g), max(d.r, d.g))) : vec4(1.0);
    return (a * weight.x + b * weight.y + c * weight.z + d * weight.w) / dot(weight, vec4(1.0));
  }
  void main() {
    vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0), d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0), g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
    vec3 j = at(-1.0, 1.0), k = at(1.0, 1.0), l = at(-1.0, -1.0), m = at(1.0, -1.0);
    gl_FragColor = vec4(0.5 * box(j, k, l, m) + 0.125 * (box(a, b, d, e) + box(b, c, e, f) + box(d, e, g, h) + box(e, f, h, i)), 1.0);
  }
`;

const SPREAD = /* glsl */ `
  uniform sampler2D uFrom;   // the smaller, softer one
  uniform sampler2D uOnto;
  uniform vec2 uPixel;
  uniform float uShare;
  varying vec2 vUv;
  vec3 at(float x, float y) { return texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb; }
  void main() {
    vec3 soft = 4.0 * at(0.0, 0.0) + 2.0 * (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
    gl_FragColor = vec4(mix(texture2D(uOnto, vUv).rgb, soft / 16.0, uShare), 1.0);
  }
`;

const PRINT = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uGlow;
  uniform float uExposure, uContrast, uBloom, uSaturation, uVignette, uFoot, uGrain, uAspect, uSeed;
  uniform vec3 uShadows, uLights;
  varying vec2 vUv;

  /** ACES filmic curve, fitted by Stephen Hill. */
  vec3 film(vec3 color) {
    const mat3 IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    color = IN * color;
    color = (color * (color + 0.0245786) - 0.000090537) / (color * (0.983729 * color + 0.4329510) + 0.238081);
    return clamp(OUT * color, 0.0, 1.0);
  }
  float random(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  void main() {
    vec3 light = mix(texture2D(uScene, vUv).rgb, texture2D(uGlow, vUv).rgb, uBloom);
    vec2 fromMiddle = (vUv - 0.5) * vec2(uAspect, 1.0) / length(vec2(uAspect, 1.0)) * 2.0;
    light *= uExposure * (1.0 - uVignette * smoothstep(0.25, 1.1, length(fromMiddle)));
    light *= 1.0 - uFoot * smoothstep(0.42, 0.16, vUv.y);
    float level = max(dot(light, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
    light *= pow(level / 0.18, uContrast - 1.0);
    vec3 color = film(light);
    float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(mix(vec3(grey), color, uSaturation), 0.0) * mix(vec3(1.0), uLights, smoothstep(0.15, 0.9, grey));
    color += uShadows * (1.0 - smoothstep(0.0, 0.3, grey));
    vec3 seen = mix(color * 12.92, 1.055 * pow(max(color, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
    // Two throws of the dice: the grain of a film gathers around the middle. It also keeps soft skies free of steps
    vec2 grainAt = gl_FragCoord.xy + uSeed;
    float grain = random(grainAt) + random(grainAt + 71.7) - 1.0;
    seen += grain * uGrain * (0.35 + 0.65 * (1.0 - smoothstep(0.35, 1.0, grey)));
    gl_FragColor = vec4(seen, 1.0);
  }
`;

const passOf = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: PASS_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

/** Without half floats very bright light is cut off, and glows less. */
const bufferOptions = (gl: THREE.WebGLRenderer) => ({
  type: gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
});

export class Darkroom {
  private readonly negative: THREE.WebGLRenderTarget;
  private readonly small: THREE.WebGLRenderTarget[] = [];
  private readonly soft: THREE.WebGLRenderTarget[] = [];
  private readonly shrink = passOf(SHRINK, { uFrom: { value: null }, uPixel: { value: new THREE.Vector2() }, uIsFirst: { value: 0 } });
  private readonly spread = passOf(SPREAD, { uFrom: { value: null }, uOnto: { value: null }, uPixel: { value: new THREE.Vector2() }, uShare: { value: 0.62 } });
  private readonly print: THREE.ShaderMaterial;
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly stage = new THREE.Scene();
  private readonly eye = new THREE.Camera();

  constructor(private readonly gl: THREE.WebGLRenderer, private readonly width: number, private readonly height: number) {
    const options = bufferOptions(gl);
    this.negative = new THREE.WebGLRenderTarget(width, height, { ...options, samples: SAMPLES });
    for (let k = 1; k <= LEVELS; k++) {
      const [w, h] = [Math.max(1, width >> k), Math.max(1, height >> k)];
      this.small.push(new THREE.WebGLRenderTarget(w, h, { ...options, depthBuffer: false }));
      if (k < LEVELS) this.soft.push(new THREE.WebGLRenderTarget(w, h, { ...options, depthBuffer: false }));
    }
    this.print = passOf(PRINT, {
      uScene: { value: this.negative.texture }, uGlow: { value: null }, uExposure: { value: 1 }, uContrast: { value: 1 }, uBloom: { value: 0 }, uSaturation: { value: 1 },
      uVignette: { value: 0 }, uFoot: { value: 0 }, uGrain: { value: 0 }, uAspect: { value: width / height }, uSeed: { value: 0 }, uShadows: { value: new THREE.Vector3() }, uLights: { value: new THREE.Vector3() },
    });
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  /** Everything that `expose` draws ends up on the negative, one layer on top of the other. */
  expose(expose: () => void): void {
    this.gl.setRenderTarget(this.negative);
    this.gl.setClearColor(0x000000, 1);
    this.gl.clear(true, true, true);
    expose();
  }

  /** @param frame number of the picture in a film, for its own grain */
  develop(look: Look, frame = 0): HTMLCanvasElement {
    this.small.forEach((target, k) => {
      const from = k === 0 ? this.negative : this.small[k - 1];
      this.shrink.uniforms.uFrom.value = from.texture;
      this.shrink.uniforms.uPixel.value.set(1 / from.width, 1 / from.height);
      this.shrink.uniforms.uIsFirst.value = k === 0 ? 1 : 0;
      this.run(this.shrink, target);
    });
    let glow = this.small[LEVELS - 1];
    for (let k = LEVELS - 2; k >= 0; k--) {
      this.spread.uniforms.uFrom.value = glow.texture;
      this.spread.uniforms.uOnto.value = this.small[k].texture;
      this.spread.uniforms.uPixel.value.set(1 / glow.width, 1 / glow.height);
      this.run(this.spread, this.soft[k]);
      glow = this.soft[k];
    }
    const { uniforms } = this.print;
    uniforms.uGlow.value = glow.texture;
    uniforms.uExposure.value = look.exposure;
    uniforms.uContrast.value = look.contrast;
    uniforms.uBloom.value = look.bloom;
    uniforms.uSaturation.value = look.saturation;
    uniforms.uVignette.value = look.vignette;
    uniforms.uFoot.value = look.foot;
    uniforms.uGrain.value = look.grain;
    uniforms.uSeed.value = (frame * 17.31) % 977;
    uniforms.uShadows.value.set(...look.shadows);
    uniforms.uLights.value.set(...look.lights);
    this.run(this.print, null);
    return this.gl.domElement;
  }

  private run(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.gl.setRenderTarget(target);
    this.gl.render(this.stage, this.eye);
  }

  close(): void {
    [this.negative, ...this.small, ...this.soft].forEach(target => target.dispose());
    [this.shrink, this.spread, this.print].forEach(material => material.dispose());
    this.quad.geometry.dispose();
  }
}
