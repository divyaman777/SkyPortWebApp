/**
 * film-camera.ts
 *
 * Photographs the launch site as a camera does. The scene is drawn in the light
 * it really has, however bright; then come the clouds of steam, the fire, the
 * light that spreads in the lens, the shimmer of hot air, and the film.
 */

import * as THREE from 'three';
import { cloudAt, CLOUDS, TO_CLOUD_BOX } from '@/lib/starship/clouds';
import { SITE_TONE_MAPPING } from '../sites/tone-curve';
import { billowTexture } from './billows';
import { CLOUD_FRAGMENT, CLOUD_GLSL, FULL_VERTEX, VIEW_GLSL } from './cloud-shader';
import type { CloudVolumes, Volume } from './cloud-volume';
import type { SiteLight } from './site-light';

/** Things that glow or drift are drawn after the clouds behind them: they are on a layer of their own. */
export const FIRE_LAYER = 1;

/** The distance to what is solid, for everything that is drawn with the fire. */
export const solidView = {
  uSolid: { value: null as THREE.Texture | null },
  uSolidRange: { value: new THREE.Vector2(1, 1000) },
  uPictureSize: { value: new THREE.Vector2(1, 1) },
  /** 0 while the graphics card itself compares distances. */
  uChecksSolid: { value: 0 },
};
/** Metres of depth to what is solid behind this picture element. */
export const SOLID_GLSL = /* glsl */ `
  uniform sampler2D uSolid;
  uniform vec2 uSolidRange, uPictureSize;
  uniform float uChecksSolid;
  float solidDepth() {
    if (uChecksSolid < 0.5) return 1e9;
    float d = texture2D(uSolid, gl_FragCoord.xy / uPictureSize).r;
    return d >= 1.0 ? 1e9 : uSolidRange.x * uSolidRange.y / (uSolidRange.y - d * (uSolidRange.y - uSolidRange.x));
  }`;

const COMPOSE = /* glsl */ `
  ${CLOUD_GLSL}
  ${VIEW_GLSL}
  uniform sampler2D uScene, uBehind;
  uniform vec2 uCloudTexel;
  uniform vec3 uFirelight;
  uniform float uHasCloud, uStrength;
  uniform vec3 uSunlight, uSkylight;
  in vec2 vUv;
  out vec4 colour;
  ${/* The clouds are drawn with fewer pixels: at the edge of something solid only those count that saw the same thing */''}
  vec4 sharpened(sampler2D cloud, float here) {
    vec2 at = vUv / uCloudTexel - 0.5, f = fract(at), base = (floor(at) + 0.5) * uCloudTexel;
    vec4 sum = vec4(0.0);
    float all = 0.0;
    for (int k = 0; k < 4; k++) {
      vec2 step_ = vec2(k & 1, k >> 1), uv = base + step_ * uCloudTexel;
      vec2 share = mix(1.0 - f, f, step_);
      float weight = share.x * share.y / (0.02 + abs(1.0 - min(depthAt(uv), 4e4) / min(here, 4e4)));
      sum += textureLod(cloud, uv, 0.0) * weight;
      all += weight;
    }
    return sum / max(all, 1e-5);
  }`;

/**
 * Salt and water in the sea air, which the sky of the launch sites (lib/sites/atmosphere.ts) leaves out. The airports
 * nearby reported a clear view over 16 km, the most that they report: here an outline fades away after 48 km.
 */
const HAZE = /* glsl */ `
  const float HAZE_PER_M = 3.9 / 48000.0, HAZE_HEIGHT = 1100.0;
  vec3 hazy(vec3 seen, vec3 way, float reach) {
    float low = exp(-max(uEye.y, 0.0) / HAZE_HEIGHT) * HAZE_PER_M;
    float rise = way.y / HAZE_HEIGHT;
    float path = min(reach, 90000.0);
    float air = abs(rise * path) < 1e-3 ? low * path : low * (1.0 - exp(-rise * path)) / rise;
    float facing = dot(way, uSun);
    float forwards = 0.0406 * pow(1.49 - 1.4 * facing, -1.5) * 0.85 + 0.0119;
    // Most of the light in it has been scattered more than once, by the sea and the land too
    vec3 lit = (uSunlight * 3.14159 * forwards + uSkylight * 0.62) * vec3(2.05, 2.16, 2.2);
    float share = 1.0 - exp(-max(air, 0.0));
    return mix(seen, lit, share);
  }`;

const COMPOSE_SCENE = /* glsl */ `
  ${COMPOSE}
  ${HAZE}
  void main() {
    vec3 seen = texture(uScene, vUv).rgb;
    float depth = depthAt(vUv);
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 way = uAhead + ndc.x * uRight + ndc.y * uUp;
    if (uHasCloud > 0.5) {
      vec3 q = inBox(uEye + way * depth);
      if (depth < 1e6 && all(greaterThan(q, vec3(0.0, -0.1, 0.0))) && all(lessThan(q, vec3(1.0)))) {
        vec2 rim = min(q.xz, 1.0 - q.xz);
        float inside = smoothstep(0.0, 0.06, min(rim.x, rim.y)) * uStrength;
        vec4 light = lightAt(vec3(q.x, max(q.y, 0.02), q.z) + uSun * 9.0 / uBox);
        // The clouds throw shadows on the ground, and the fire lights it up
        seen *= mix(1.0, 0.26 + 0.74 * light.x, inside);
        seen += seen * uFirelight * light.w * 1.0 * inside;
      }
    }
    seen = hazy(seen, normalize(way), depth * length(way));
    if (uHasCloud > 0.5) {
      vec4 cloud = sharpened(uBehind, depth);
      seen = seen * (1.0 - cloud.a) + cloud.rgb;
    }
    colour = vec4(seen, 1.0);
  }`;

const COMPOSE_FRONT = /* glsl */ `
  ${COMPOSE}
  void main() { colour = sharpened(uBehind, depthAt(vUv)); }`;

/** The steps of neighbouring lines of sight start at nine different distances: averaged, they leave no pattern. */
const CALM = /* glsl */ `
  ${VIEW_GLSL}
  uniform sampler2D uFront, uBehind;
  uniform vec2 uCloudTexel;
  in vec2 vUv;
  layout(location = 0) out vec4 front;
  layout(location = 1) out vec4 behind;
  void main() {
    front = behind = vec4(0.0);
    float here = min(depthAt(vUv), 4e4), all = 0.0;
    for (int k = 0; k < 9; k++) {
      vec2 uv = vUv + vec2(k % 3 - 1, k / 3 - 1) * uCloudTexel;
      float weight = 1.0 / (0.03 + abs(1.0 - min(depthAt(uv), 4e4) / here));
      front += textureLod(uFront, uv, 0.0) * weight;
      behind += textureLod(uBehind, uv, 0.0) * weight;
      all += weight;
    }
    front /= all;
    behind /= all;
  }`;

const HALVE = /* glsl */ `
  uniform sampler2D uPicture;
  uniform vec2 uTexel;
  uniform float uIsFirst;
  in vec2 vUv;
  out vec4 colour;
  vec3 at(float x, float y) { return texture(uPicture, vUv + vec2(x, y) * uTexel).rgb; }
  // A single very bright spot must not flicker as it moves from pixel to pixel
  vec3 calm(vec3 c) { return uIsFirst > 0.5 ? c / (1.0 + 0.12 * max(c.r, max(c.g, c.b))) : c; }
  void main() {
    vec3 sum = calm(at(0.0, 0.0)) * 0.125;
    sum += (calm(at(-1.0, -1.0)) + calm(at(1.0, -1.0)) + calm(at(-1.0, 1.0)) + calm(at(1.0, 1.0))) * 0.125;
    sum += (calm(at(-2.0, -2.0)) + calm(at(2.0, -2.0)) + calm(at(-2.0, 2.0)) + calm(at(2.0, 2.0))) * 0.03125;
    sum += (calm(at(0.0, -2.0)) + calm(at(-2.0, 0.0)) + calm(at(2.0, 0.0)) + calm(at(0.0, 2.0))) * 0.0625;
    colour = vec4(sum, 1.0);
  }`;

const DOUBLE = /* glsl */ `
  uniform sampler2D uPicture;
  uniform vec2 uTexel;
  uniform float uShare;
  in vec2 vUv;
  out vec4 colour;
  void main() {
    vec3 sum = texture(uPicture, vUv).rgb * 4.0;
    for (int k = 0; k < 4; k++) {
      float s = k < 2 ? -1.0 : 1.0, r = (k & 1) == 0 ? -1.0 : 1.0;
      sum += texture(uPicture, vUv + vec2(s, r) * uTexel).rgb;
      sum += texture(uPicture, vUv + (r < 0.0 ? vec2(s, 0.0) : vec2(0.0, s)) * uTexel).rgb * 2.0;
    }
    colour = vec4(sum / 16.0, uShare);
  }`;

const DEVELOP = /* glsl */ `
  uniform sampler2D uPicture, uGlow;
  uniform vec4 uHeat;     // where hot air rises: middle, half width and lower end, in shares of the picture
  uniform float uHeatPower, uSeconds, uAspect, uGrain, uVignette, uGlowShare, uContrast, uUnfolded;
  in vec2 vUv;
  layout(location = 0) out highp vec4 pc_colour;
  #define gl_FragColor pc_colour
  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float wave(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y) - 0.5;
  }
  void main() {
    vec2 uv = vUv;
    if (uHeatPower > 0.0) {
      vec2 off = vec2((uv.x - uHeat.x) * uAspect, uv.y - uHeat.w);
      float hot = exp(-off.x * off.x / (uHeat.z * uHeat.z)) * smoothstep(0.35, -0.02, off.y) * uHeatPower;
      vec2 p = vec2(uv.x * uAspect, uv.y) / max(uHeat.z, 0.02) * 5.0;
      uv += vec2(wave(p + vec2(0.0, -uSeconds * 9.0)), wave(p * 1.7 + vec2(7.0, -uSeconds * 13.0))) * hot * uHeat.z * 0.045;
    }
    vec3 light = mix(texture(uPicture, uv).rgb, texture(uGlow, uv).rgb, uGlowShare);
    vec2 aside = (vUv - 0.5) * vec2(min(uAspect, 1.8), 1.0);
    light *= 1.0 - uVignette * dot(aside, aside);
    light /= 1.0 + uUnfolded * light;
    gl_FragColor = vec4(light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // What a camera adds to make a picture on a flat screen look as deep as the real thing
    vec3 shown = clamp(gl_FragColor.rgb, 0.0, 1.0);
    shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), uContrast);
    float grey = dot(shown, vec3(0.299, 0.587, 0.114));
    gl_FragColor.rgb = max(mix(vec3(grey), shown, 1.0 + 0.25 * uContrast), 0.0);
    // Film grain, strongest in the middle tones; it also hides the steps between 256 shades
    float grain = chance(gl_FragCoord.xy + fract(uSeconds * 7.31) * 311.0) + chance(gl_FragCoord.yx * 1.31 + fract(uSeconds * 5.17) * 173.0) - 1.0;
    gl_FragColor.rgb += grain * (0.0045 + uGrain * (1.0 - abs(grey * 2.0 - 1.0) * 0.6));
  }`;

const WHITEST = 0.93;
/** A finished picture turned back into light. Its whitest places count for more, since they were brighter than a screen can show. */
const UNFOLD = /* glsl */ `
  uniform sampler2D uPicture;
  in vec2 vUv;
  layout(location = 0) out highp vec4 light;
  void main() {
    vec3 shown = texture(uPicture, vUv).rgb;
    vec3 linear = mix(shown / 12.92, pow((shown + 0.055) / 1.055, vec3(2.4)), step(0.04045, shown));
    light = vec4(linear / (1.0 - ${WHITEST} * linear), 1.0);
  }`;

const GLOW_LEVELS = 6;
const vector = () => ({ value: new THREE.Vector3() });

/** A shader that fills the whole picture. */
class Pass {
  private static readonly triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  private static readonly camera = new THREE.Camera();
  readonly material: THREE.ShaderMaterial;
  private readonly scene = new THREE.Scene();

  constructor(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, options: THREE.ShaderMaterialParameters = {}) {
    this.material = new THREE.ShaderMaterial({ vertexShader: FULL_VERTEX, fragmentShader, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...options });
    const mesh = new THREE.Mesh(Pass.triangle, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  draw(gl: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    gl.setRenderTarget(target);
    gl.render(this.scene, Pass.camera);
  }

  dispose(): void { this.material.dispose(); }
}

/** Lays one picture over another that is there already. */
const OVER: THREE.ShaderMaterialParameters = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export interface Finish {
  /** Steps along each line of sight through the clouds. */
  steps: number;
  /** Pixels of the clouds for each pixel of the picture, along one side. */
  cloudSharpness: number;
}

const EXPOSURE = 1.18;
/** Looking down there is no bright sky in the picture: the camera lets in more light, as its meter would. */
const OPENS_FOR_LAND = 0.3;

export interface Exposure {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Seconds after liftoff. */
  mission: number;
  /** What is at the camera's zero, on pad axes. */
  origin: THREE.Vector3;
  light: SiteLight;
  /** Where the fire is, on pad axes, and how strong, 0 to 1; its colour and brightness as white paper close to it would send back. */
  fire: { at: THREE.Vector3; power: number; light: THREE.Vector3 };
  seconds: number;
  /** A picture to keep gets its grain and its darker corners from the darkroom. */
  isForKeeps: boolean;
  /** Draws something in front of the clouds; it gets the depth of the solid things. */
  drawWord?: (solid: THREE.Texture) => void;
}

const [toBox, corner, base] = [new THREE.Matrix3(), new THREE.Vector3(), new THREE.Vector3()];
const inverse = new THREE.Matrix4();

export class FilmCamera {
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly picture: THREE.WebGLRenderTarget;
  private readonly rawCloud: THREE.WebGLRenderTarget;
  private readonly cloud: THREE.WebGLRenderTarget;
  private readonly glow: THREE.WebGLRenderTarget[];
  private readonly view = {
    uDepth: { value: null as THREE.Texture | null }, uRange: { value: new THREE.Vector2() }, uEye: vector(), uAhead: vector(), uRight: vector(), uUp: vector(),
    uLightA: { value: null as THREE.Texture | null }, uLightB: { value: null as THREE.Texture | null }, uBox: vector(), uShare: { value: 0 }, uSun: vector(), uStrength: { value: 0 }, uFirelight: vector(),
  };
  /** The look into the clouds, one for each number of steps: a graphics card takes long to get such a program ready. */
  private readonly looks = new Map<number, Pass>();
  private readonly lookUniforms: Record<string, THREE.IUniform>;
  private readonly calm: Pass;
  private readonly composeScene: Pass;
  private readonly composeFront: Pass;
  private readonly halve = new Pass(HALVE, { uPicture: { value: null }, uTexel: { value: new THREE.Vector2() }, uIsFirst: { value: 0 } });
  private readonly unfold = new Pass(UNFOLD, { uPicture: { value: null } });
  /** What has been drawn on the screen. */
  private drawn: THREE.FramebufferTexture | null = null;
  private readonly double = new Pass(DOUBLE, { uPicture: { value: null }, uTexel: { value: new THREE.Vector2() }, uShare: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  private readonly develop = new Pass(DEVELOP, {
    uPicture: { value: null }, uGlow: { value: null }, uHeat: { value: new THREE.Vector4() }, uHeatPower: { value: 0 }, uSeconds: { value: 0 }, uAspect: { value: 1 }, uGrain: { value: 0 }, uVignette: { value: 0 }, uGlowShare: { value: 0 }, uContrast: { value: 0 }, uUnfolded: { value: 0 },
  }, { toneMapped: true });

  constructor(private readonly gl: THREE.WebGLRenderer, readonly clouds: CloudVolumes, private finish: Finish) {
    const light = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...light, depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.picture = new THREE.WebGLRenderTarget(4, 4, light);
    this.rawCloud = new THREE.WebGLRenderTarget(4, 4, { ...light, count: 2 });
    this.cloud = new THREE.WebGLRenderTarget(4, 4, { ...light, count: 2 });
    this.glow = Array.from({ length: GLOW_LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, light));
    this.view.uDepth.value = this.scene.depthTexture;
    const nothing = { value: null as THREE.Texture | null };
    this.lookUniforms = {
      ...this.view, uSteamA: { ...nothing }, uSteamB: { ...nothing }, uMotionA: { ...nothing }, uMotionB: { ...nothing }, uClearA: { ...nothing }, uClearB: { ...nothing }, uBillows: { value: billowTexture() },
      uSince: { value: 0 }, uUntil: { value: 0 }, uAge: { value: 0 }, uTime: { value: 0 }, uPixel: { value: 0 }, uFlame: { value: new THREE.Vector2() }, uSunlight: vector(), uSkylight: vector(),
    };
    this.calm = new Pass(CALM, { ...this.view, uFront: { value: this.rawCloud.textures[0] }, uBehind: { value: this.rawCloud.textures[1] }, uCloudTexel: { value: new THREE.Vector2() } });
    const compose = () => ({ ...this.view, uScene: { value: this.scene.texture }, uBehind: { value: this.cloud.textures[1] }, uCloudTexel: { value: new THREE.Vector2() }, uHasCloud: { value: 0 }, uSunlight: vector(), uSkylight: vector() });
    this.composeScene = new Pass(COMPOSE_SCENE, compose());
    this.composeFront = new Pass(COMPOSE_FRONT, { ...compose(), uBehind: { value: this.cloud.textures[0] } }, OVER);
  }

  /** Coarser clouds for a picture that has to be there sooner. */
  setFinish(finish: Finish): void {
    if (finish === this.finish) return;
    this.finish = finish;
    this.scene.setSize(4, 4); // so that all sizes are worked out again
  }

  private get look(): Pass {
    const { steps } = this.finish;
    let look = this.looks.get(steps);
    if (!look) this.looks.set(steps, look = new Pass(CLOUD_FRAGMENT, this.lookUniforms, { defines: { STEPS: steps } }));
    return look;
  }

  private fit(out: THREE.WebGLRenderTarget | null): void {
    const size = out ? new THREE.Vector2(out.width, out.height) : this.gl.getDrawingBufferSize(new THREE.Vector2());
    if (this.scene.width === size.x && this.scene.height === size.y) return;
    this.scene.setSize(size.x, size.y);
    this.picture.setSize(size.x, size.y);
    for (const target of [this.rawCloud, this.cloud]) target.setSize(Math.ceil(size.x * this.finish.cloudSharpness), Math.ceil(size.y * this.finish.cloudSharpness));
    this.glow.forEach((level, k) => level.setSize(Math.max(2, size.x >> (k + 1)), Math.max(2, size.y >> (k + 1))));
    for (const pass of [this.calm, this.composeScene, this.composeFront]) pass.material.uniforms.uCloudTexel.value.set(1 / this.cloud.width, 1 / this.cloud.height);
  }

  /** Where the camera stands and looks, on the axes of the clouds. */
  private aim({ camera, origin }: Exposure): void {
    const { uEye, uAhead, uRight, uUp, uRange } = this.view;
    uRange.value.set(camera.near, camera.far);
    toBox.setFromMatrix4(TO_CLOUD_BOX);
    uEye.value.setFromMatrixPosition(camera.matrixWorld).add(origin).applyMatrix3(toBox);
    inverse.copy(camera.projectionMatrix).invert();
    // Per metre of depth: not a unit vector, so the length is put back
    const perDepth = (x: number, y: number, out: THREE.Vector3) => {
      corner.set(x, y, 0.5).applyMatrix4(inverse);
      corner.divideScalar(-corner.z);
      return out.copy(corner).applyQuaternion(camera.quaternion).applyMatrix3(toBox);
    };
    perDepth(0, 0, uAhead.value);
    perDepth(1, 0, uRight.value).sub(uAhead.value);
    perDepth(0, 1, uUp.value).sub(uAhead.value);
  }

  /** Fills in the cloud of this moment. @returns whether there is one */
  private setCloud({ mission, light, fire }: Exposure): boolean {
    const cloud = cloudAt(mission);
    const volumes = cloud && this.clouds.at(cloud);
    if (!cloud || !volumes) return false;
    const [a, b]: [Volume, Volume] = volumes;
    const { cells, cell } = CLOUDS[cloud.name];
    const { view, lookUniforms: uniforms } = this;
    view.uLightA.value = a.light.texture;
    view.uLightB.value = b.light.texture;
    view.uBox.value.set(cells[0] * cell, cells[1] * cell, cells[2] * cell);
    view.uShare.value = cloud.share;
    view.uStrength.value = cloud.strength;
    Object.assign(uniforms.uSteamA, { value: a.steam.texture });
    Object.assign(uniforms.uSteamB, { value: b.steam.texture });
    Object.assign(uniforms.uMotionA, { value: a.motion.texture });
    Object.assign(uniforms.uMotionB, { value: b.motion.texture });
    Object.assign(uniforms.uClearA, { value: a.clear.texture });
    Object.assign(uniforms.uClearB, { value: b.clear.texture });
    uniforms.uSince.value = cloud.since;
    uniforms.uUntil.value = cloud.until;
    uniforms.uAge.value = cloud.age;
    uniforms.uTime.value = mission;
    uniforms.uSunlight.value.copy(light.sunlight);
    uniforms.uSkylight.value.copy(light.skylight);
    base.copy(fire.at).applyMatrix3(toBox);
    uniforms.uFlame.value.set(fire.power > 0 ? base.x : 1e6, base.z);
    uniforms.uPixel.value = (view.uUp.value.length() * 2) / this.cloud.height;
    return true;
  }

  private spread(): void {
    const { gl, halve, double, glow } = this;
    let from: THREE.WebGLRenderTarget = this.picture;
    glow.forEach((level, k) => {
      halve.material.uniforms.uPicture.value = from.texture;
      halve.material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      halve.material.uniforms.uIsFirst.value = k === 0 ? 1 : 0;
      halve.draw(gl, level);
      from = level;
    });
    for (let k = GLOW_LEVELS - 1; k > 0; k--) {
      double.material.uniforms.uPicture.value = glow[k].texture;
      double.material.uniforms.uTexel.value.set(1 / glow[k].width, 1 / glow[k].height);
      double.material.uniforms.uShare.value = 0.62;
      double.draw(gl, glow[k - 1]);
    }
  }

  /** @param out the picture of one eye; null: the screen */
  shoot(exposure: Exposure, out: THREE.WebGLRenderTarget | null = null): void {
    const { gl, view } = this;
    const { scene, camera, light, fire, seconds, isForKeeps, drawWord, origin } = exposure;
    this.fit(out);
    const [toneMapping, autoClear] = [gl.toneMapping, gl.autoClear];
    gl.autoClear = false;
    gl.toneMapping = THREE.NoToneMapping;

    camera.layers.set(0);
    gl.setRenderTarget(this.scene);
    gl.clear(true, true, true);
    gl.render(scene, camera);

    this.aim(exposure);
    view.uSun.value.copy(light.sun).applyMatrix3(toBox);
    view.uFirelight.value.copy(fire.light);
    const hasCloud = this.setCloud(exposure);
    this.composeScene.material.uniforms.uHasCloud.value = Number(hasCloud);
    this.composeScene.material.uniforms.uSunlight.value.copy(light.sunlight);
    this.composeScene.material.uniforms.uSkylight.value.copy(light.skylight);
    if (hasCloud) {
      this.look.draw(gl, this.rawCloud);
      this.calm.draw(gl, this.cloud);
    }
    this.composeScene.draw(gl, this.picture);

    solidView.uSolid.value = this.scene.depthTexture;
    solidView.uSolidRange.value.set(camera.near, camera.far);
    solidView.uPictureSize.value.set(this.picture.width, this.picture.height);
    solidView.uChecksSolid.value = 1;
    camera.layers.set(FIRE_LAYER);
    gl.setRenderTarget(this.picture);
    const { autoUpdate } = gl.shadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.render(scene, camera);
    gl.shadowMap.autoUpdate = autoUpdate;
    camera.layers.enableAll();
    solidView.uChecksSolid.value = 0;
    if (hasCloud) this.composeFront.draw(gl, this.picture);
    gl.setRenderTarget(this.picture);
    drawWord?.(this.scene.depthTexture!);

    this.spread();
    const { uniforms } = this.develop.material;
    uniforms.uPicture.value = this.picture.texture;
    uniforms.uGlow.value = this.glow[0].texture;
    uniforms.uGlowShare.value = 0.055;
    uniforms.uSeconds.value = seconds % 100;
    uniforms.uAspect.value = this.scene.width / this.scene.height;
    // Grain would be another one for each eye, and seem to float in front of the picture
    uniforms.uGrain.value = isForKeeps || out ? 0 : 0.011;
    uniforms.uVignette.value = isForKeeps || out ? 0 : 0.2;
    uniforms.uContrast.value = isForKeeps ? 0 : 0.68;
    // Hot air above and around the flame bends the light
    base.copy(fire.at).sub(origin);
    const away = base.distanceTo(camera.position);
    base.project(camera);
    const isInSight = base.z < 1 && Math.abs(base.x) < 1.6;
    uniforms.uHeatPower.value = isInSight ? Math.min(1, fire.power * 1.4) * THREE.MathUtils.smoothstep(away, 60, 200) : 0;
    uniforms.uHeat.value.set(base.x * 0.5 + 0.5, 0, 16 / (away * view.uUp.value.length() * 2), base.y * 0.5 + 0.5);
    gl.toneMapping = SITE_TONE_MAPPING;
    gl.toneMappingExposure = isForKeeps ? 1 : EXPOSURE * (1 + OPENS_FOR_LAND * THREE.MathUtils.smoothstep(-camera.getWorldDirection(base).y, 0.25, 0.6));
    this.develop.draw(gl, out);
    Object.assign(gl, { toneMapping, autoClear });
  }

  /** What is on the screen, as a picture that can be looked up. */
  private copyOfScreen(): THREE.Texture {
    const { width, height } = this.picture;
    if (this.drawn?.image.width !== width || this.drawn.image.height !== height) {
      this.drawn?.dispose();
      this.drawn = new THREE.FramebufferTexture(width, height);
    }
    this.gl.copyFramebufferToTexture(this.drawn);
    return this.drawn;
  }

  /** Gives what has been drawn on the screen, or for one eye in its lower left corner, the glow and grain of the same camera. @param out the picture of that eye; null: the screen */
  finishDrawing(seconds: number, out: THREE.WebGLRenderTarget | null = null): void {
    const { gl } = this;
    this.fit(out);
    const { width, height } = this.picture;
    this.unfold.material.uniforms.uPicture.value = this.copyOfScreen();
    const { toneMapping } = gl;
    gl.toneMapping = THREE.NoToneMapping;
    this.unfold.draw(gl, this.picture);
    this.spread();
    const { uniforms } = this.develop.material;
    Object.assign(uniforms.uPicture, { value: this.picture.texture });
    Object.assign(uniforms.uGlow, { value: this.glow[0].texture });
    uniforms.uGlowShare.value = 0.045;
    uniforms.uUnfolded.value = WHITEST;
    uniforms.uSeconds.value = seconds % 100;
    uniforms.uAspect.value = width / height;
    uniforms.uGrain.value = out ? 0 : 0.011;
    uniforms.uVignette.value = out ? 0 : 0.2;
    uniforms.uContrast.value = 0.3;
    uniforms.uHeatPower.value = 0;
    this.develop.draw(gl, out);
    uniforms.uUnfolded.value = 0;
    gl.toneMapping = toneMapping;
  }

  dispose(): void {
    this.drawn?.dispose();
    [this.scene, this.picture, this.rawCloud, this.cloud, ...this.glow].forEach(target => target.dispose());
    [...this.looks.values(), this.calm, this.composeScene, this.composeFront, this.halve, this.double, this.unfold, this.develop].forEach(pass => pass.dispose());
  }
}
