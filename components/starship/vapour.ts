/**
 * vapour.ts
 *
 * The white vapour around a full rocket, looked through along each line of
 * sight: air that freezes at the cold walls and sinks or streams down along
 * them, and the plumes of the vents, which the wind of that day carries off
 * (SpaceX's photos of flights 12 and 14).
 */

import * as THREE from 'three';
import type { Shot } from '@/lib/starship/director';
import { coldShare, plumesAt, PLUME_POINTS, type Plume } from '@/lib/starship/vents';
import { FIRE_LAYER, SOLID_GLSL, solidView } from './film-camera';
import { noiseTexture } from './noise';
import type { SiteLight } from './site-light';

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  varying float vDepth;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vec4 seen = viewMatrix * at;
    vAt = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) + uMiddle;
    vDepth = -seen.z;
    gl_Position = projectionMatrix * seen;
  }`;

/** Walks through a box; `steamAt` says how thick the vapour is at a place. */
const marched = (steamAt: string, steps: string) => /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uEye, uMiddle, uHalf, uSun, uSunlight, uSkylight, uFirelight;
  uniform float uSeconds, uAmount, uFireAt;
  varying vec3 vAt;
  varying float vDepth;
  ${SOLID_GLSL}
  ${steamAt}
  /** The rocket itself stands in the Sun's way. */
  float beside(vec3 p) {
    float a = dot(uSun.xz, uSun.xz), b = dot(p.xz, uSun.xz);
    if (b > 0.0) return 1.0;
    float nearest = length(p.xz - uSun.xz * b / max(a, 1e-4));
    return max(smoothstep(3.6, 4.9, nearest), 0.06);
  }
  void main() {
    vec3 way = normalize(vAt - uEye);
    vec3 safe = mix(way, vec3(1e-5), vec3(lessThan(abs(way), vec3(1e-5))));
    vec3 a = (uMiddle - uHalf - uEye) / safe, b = (uMiddle + uHalf - uEye) / safe;
    vec3 low = min(a, b), high = max(a, b);
    float from = max(0.0, max(low.x, max(low.y, low.z)));
    float to = min(min(high.x, min(high.y, high.z)), solidDepth() * length(vAt - uEye) / vDepth);
    if (to <= from) discard;
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float facing = dot(way, uSun);
    float phase = 0.0119 * pow(1.36 - 1.2 * facing, -1.5) * 3.2 + 0.0199;
    float stride = (to - from) / float(${steps});
    vec3 light = vec3(0.0);
    float through = 1.0;
    for (int i = 0; i < ${steps}; i++) {
      vec3 p = uEye + way * (from + (float(i) + grain) * stride);
      float steam = steamAt(p);
      if (steam < 0.004) continue;
      float shade = exp(-(steamAt(p + uSun * 0.7) * 0.9 + steamAt(p + uSun * 2.2) * 2.2));
      float sunny = beside(p) * shade;
      vec3 shine = uSunlight * 3.14159 * (sunny * phase * 2.0 + 0.055 * (0.25 + 0.75 * sunny)) + uSkylight * 0.7;
      shine += uFirelight * exp(-max(p.y - uFireAt, 0.0) / 17.0);
      float gone = 1.0 - exp(-steam * stride);
      light += through * gone * shine;
      through *= 1.0 - gone;
      if (through < 0.02) break;
    }
    if (through > 0.996) discard;
    gl_FragColor = vec4(light, 1.0 - through);
  }`;

const CURTAIN = /* glsl */ `
  uniform vec3 uWind;       // of the air past the rocket, on its own axes, m/s
  uniform vec4 uTanks[3];   // from, to, how cold, 0
  uniform float uFall;      // metres that the vapour has come down so far
  uniform float uReach;     // how thick the layer gets, per metre
  float steamAt(vec3 p) {
    float out_ = length(p.xz) - 4.5;
    if (out_ < -0.3) return 0.0;
    float all = 0.0;
    vec2 blown = uWind.xz / max(length(uWind.xz), 1e-3);
    float lee = dot(normalize(p.xz), blown) * min(1.0, length(uWind.xz) / 3.0);
    for (int k = 0; k < 3; k++) {
      float below = uTanks[k].y - p.y;
      if (below <= 0.0) continue;
      float past = max(0.0, uTanks[k].x - p.y);
      float layer = (0.28 + uReach * below) * (1.0 + 1.5 * max(lee, 0.0));
      float x = out_ / layer;
      all += uTanks[k].z * exp(-x * x) * smoothstep(0.0, 3.0, below) * exp(-past / 9.0) / (0.75 + layer * 0.55);
    }
    if (all < 0.01) return 0.0;
    float y = p.y + uFall;
    float broad = texture(uNoise, vec3(p.x / 13.0, y / 34.0, p.z / 13.0)).r;
    vec2 fine = texture(uNoise, vec3(p.x / 4.1, y / 15.0 + 0.3, p.z / 4.1)).rg;
    float finest = texture(uNoise, vec3(p.x / 1.5, y / 5.0, p.z / 1.5)).g;
    float wisps = broad * 0.42 + fine.r * 0.36 + finest * 0.22;
    return all * uAmount * smoothstep(0.42, 0.78, wisps) * 1.9;
  }`;

const PLUME = /* glsl */ `
  uniform vec4 uWay[${PLUME_POINTS}];   // the middle of the plume, and its half width
  float steamAt(vec3 p) {
    float nearest = 1e9, along = 0.0, wide = 1.0;
    for (int k = 0; k < ${PLUME_POINTS - 1}; k++) {
      vec3 from = uWay[k].xyz, leg = uWay[k + 1].xyz - from;
      float t = clamp(dot(p - from, leg) / dot(leg, leg), 0.0, 1.0);
      float width = mix(uWay[k].w, uWay[k + 1].w, t);
      float d = length(p - from - leg * t) / width;
      if (d < nearest) { nearest = d; along = (float(k) + t) / ${(PLUME_POINTS - 1).toFixed(1)}; wide = width; }
    }
    if (nearest > 1.5) return 0.0;
    vec3 q = p - (uWay[${PLUME_POINTS - 1}].xyz - uWay[1].xyz) * uSeconds / 6.0;
    float broad = texture(uNoise, q / 9.0).g, fine = texture(uNoise, q / 3.1 + 0.4).r, finest = texture(uNoise, q / 1.15).g;
    float lumps = broad * 0.5 + fine * 0.32 + finest * 0.18;
    float thick = exp(-nearest * nearest * 2.2) - (1.0 - lumps) * (0.35 + 0.5 * along);
    return max(thick, 0.0) * uAmount * 1.7 * pow(1.0 - along, 1.2) * smoothstep(0.0, 0.03, along) / (0.5 + wide * 0.45);
  }`;

const vector = () => ({ value: new THREE.Vector3() });
const box = new THREE.BoxGeometry(1, 1, 1);

function volume(steamAt: string, steps: number, own: Record<string, THREE.IUniform>): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    vertexShader: `uniform vec3 uMiddle;\n${VERTEX}`, fragmentShader: marched(steamAt, String(steps)), side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uNoise: { value: noiseTexture() }, uEye: vector(), uMiddle: vector(), uHalf: vector(), uSun: vector(), uSunlight: vector(), uSkylight: vector(), uFirelight: vector(),
      uSeconds: { value: 0 }, uAmount: { value: 0 }, uFireAt: { value: 0 }, ...solidView, ...own,
    },
  });
  const mesh = new THREE.Mesh(box, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(FIRE_LAYER);
  return mesh;
}

/** Heights of the cold tanks above the booster's engines, and how much vapour comes off them. */
const TANKS = [[3, 45, 1], [47, 66, 0.85], [76, 98, 0.1]] as const;
const TOP = 100;
const TAIL = 24; // metres behind the engines
const WIDTH = 15;

const [sun, wind] = [new THREE.Vector3(), new THREE.Vector3()];
const back = new THREE.Quaternion();

export class Vapour {
  /** On the axes of the pad. */
  readonly root = new THREE.Group();
  private readonly curtain;
  private readonly plumes;
  private readonly ways: Plume[] = [];
  private readonly rocket = { base: new THREE.Vector3(), back: new THREE.Quaternion() };

  /** @param steps along each line of sight */
  constructor(steps: number) {
    this.curtain = volume(CURTAIN, steps, { uWind: vector(), uTanks: { value: TANKS.map(tank => new THREE.Vector4(...tank)) }, uFall: { value: 0 }, uReach: { value: 0 } });
    this.plumes = plumesAt(-1, 0, this.ways).map(() => volume(PLUME, steps, { uWay: { value: Array.from({ length: PLUME_POINTS }, () => new THREE.Vector4()) } }));
    this.root.add(this.curtain, ...this.plumes);
    // Each eye looks from a place of its own
    const eyeOf = (camera: THREE.Camera, { uEye }: Record<string, THREE.IUniform>): THREE.Vector3 => uEye.value.setFromMatrixPosition(camera.matrixWorld).sub(this.root.position);
    this.curtain.onBeforeRender = (_, __, camera) => { eyeOf(camera, this.curtain.material.uniforms).sub(this.rocket.base).applyQuaternion(this.rocket.back); };
    this.plumes.forEach(plume => { plume.onBeforeRender = (_, __, camera) => { eyeOf(camera, plume.material.uniforms); }; });
  }

  setLight({ sunlight, skylight }: SiteLight): void {
    for (const { material: { uniforms } } of [this.curtain, ...this.plumes]) {
      uniforms.uSunlight.value.copy(sunlight);
      uniforms.uSkylight.value.copy(skylight);
    }
  }

  /** @param firelight what white paper close to the fire sends back */
  show({ mission, booster, isOnSite }: Shot, light: SiteLight, firelight: THREE.Vector3): void {
    const amount = isOnSite ? coldShare(mission) : 0;
    this.root.visible = amount > 0;
    if (!this.root.visible) return;

    const speed = booster.speed.length();
    const { uniforms } = this.curtain.material;
    const [low, high] = [-Math.min(TAIL, speed * 0.6), TOP];
    this.curtain.position.set(0, (low + high) / 2, 0).applyQuaternion(booster.turn).add(booster.base);
    this.curtain.quaternion.copy(booster.turn);
    this.curtain.scale.set(WIDTH, high - low, WIDTH);
    uniforms.uMiddle.value.set(0, (low + high) / 2, 0);
    uniforms.uHalf.value.set(WIDTH / 2, (high - low) / 2, WIDTH / 2);
    back.copy(booster.turn).invert();
    this.rocket.base.copy(booster.base);
    this.rocket.back.copy(back);
    uniforms.uSun.value.copy(sun.copy(light.sun).applyQuaternion(back));
    uniforms.uWind.value.copy(wind.copy(this.ways[0].wind).sub(booster.speed).applyQuaternion(back));
    // It keeps back a third of the speed of the air
    uniforms.uFall.value = mission * 1.4 + Math.max(0, booster.base.y) * 0.45;
    uniforms.uReach.value = THREE.MathUtils.lerp(0.016, 0.045, Math.min(1, speed / 40));
    uniforms.uAmount.value = amount * THREE.MathUtils.lerp(0.55, 1.5, Math.min(1, speed / 25));
    uniforms.uFirelight.value.copy(firelight);
    uniforms.uFireAt.value = 0;

    plumesAt(mission, booster.base.y, this.ways);
    this.plumes.forEach((mesh, k) => {
      const { points, strength, low: from0, high: to0 } = this.ways[k];
      mesh.visible = strength > 0;
      if (!mesh.visible) return;
      const own = mesh.material.uniforms;
      own.uMiddle.value.addVectors(from0, to0).multiplyScalar(0.5);
      own.uHalf.value.subVectors(to0, from0).multiplyScalar(0.5);
      mesh.position.copy(own.uMiddle.value);
      mesh.scale.copy(own.uHalf.value).multiplyScalar(2);
      points.forEach((point, i) => own.uWay.value[i].copy(point));
      own.uSun.value.copy(light.sun);
      own.uSeconds.value = mission;
      own.uAmount.value = strength;
      own.uFirelight.value.copy(firelight);
      own.uFireAt.value = booster.base.y;
    });
  }

  dispose(): void { [this.curtain, ...this.plumes].forEach(({ material }) => material.dispose()); }
}
