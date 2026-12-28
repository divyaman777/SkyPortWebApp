/**
 * exhaust.ts
 *
 * The fire behind the engines. Each picture element adds up the glowing gas along
 * its line of sight. Near the engines every one has a jet of its own; farther
 * back they become one column. In thick air that is as narrow as the rocket and
 * pink, with white streaks; the thinner the air, the wider and fainter it opens
 * (SpaceX's photos of flights 12 to 16).
 */

import * as THREE from 'three';
import type { EngineRing } from './vehicles';
import { FIRE_LAYER, SOLID_GLSL, solidView } from './film-camera';
import { noiseTexture } from './noise';

const VERTEX = /* glsl */ `
  uniform float uWidest, uLength;
  varying vec3 vAt;
  varying float vDepth;
  void main() {
    vAt = vec3(position.x * uWidest, position.y * uLength, position.z * uWidest);
    vec4 seen = modelViewMatrix * vec4(vAt, 1.0);
    vDepth = -seen.z;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uEye;       // on the axes of the flame: y against the flow
  uniform float uWidest, uLength, uSeconds, uPower;
  uniform float uRadius;   // of the engines together
  uniform float uOpen;     // how far it opens: 0 = as narrow as the engines
  uniform float uBend;     // metres in which it opens
  uniform float uThin;     // 0 = at sea level, 1 = in space
  uniform float uFloor;    // on the axis of the flame, where the ground stops it
  uniform float uSoftEnd;  // metres in which it ends there
  uniform float uDiamonds;
  uniform vec3 uRings[3];  // engines, distance from the middle, radius of one
  uniform vec3 uBurning;   // share of each ring's engines
  uniform float uBright;
  varying vec3 vAt;
  varying float vDepth;
  ${SOLID_GLSL}

  float radiusAt(float s) { return uRadius * (1.0 + uOpen * (1.0 - exp(-s / uBend)) + 0.0035 * s / uRadius); }

  /** Distance to the nearest burning jet of a ring, in radii of that jet. */
  float jets(vec3 p, float s, float turn, vec3 ring, float burning) {
    if (burning <= 0.0) return 9.0;
    float part = 6.2831853 / ring.x;
    float k = floor(turn / part + 0.5);
    // When only some burn, they are spread evenly
    if (burning < 0.99 && mod(k + 0.001, floor(1.0 / burning + 0.5)) > 0.5) return 9.0;
    float a = k * part;
    float out1 = ring.y * (1.0 + 0.4 * uOpen * (1.0 - exp(-s / uBend)));
    float jet = ring.z * (0.92 + s * (0.020 + 0.10 * uThin) );
    return length(p.xz - vec2(sin(a), cos(a)) * out1) / jet;
  }

  void main() {
    vec3 way = normalize(vAt - uEye);
    // Through the cylinder around the flame
    float a = dot(way.xz, way.xz) + 1e-6, b = dot(uEye.xz, way.xz), c = dot(uEye.xz, uEye.xz) - uWidest * uWidest;
    float root = b * b - a * c;
    if (root <= 0.0) discard;
    root = sqrt(root);
    vec2 span = vec2(max(0.0, (-b - root) / a), (-b + root) / a);
    float low = max(-uLength, uFloor);
    float dy = abs(way.y) < 1e-5 ? 1e-5 : way.y;
    vec2 ends = vec2((low - uEye.y) / dy, -uEye.y / dy);
    span = vec2(max(span.x, min(ends.x, ends.y)), min(span.y, max(ends.x, ends.y)));
    span.y = min(span.y, solidDepth() * length(vAt - uEye) / vDepth);
    if (span.y <= span.x) discard;

    // Steps lie closer together where the line passes the middle of the flame
    float middle = clamp(-b / a, span.x, span.y);
    float before = middle - span.x, after = span.y - middle;
    float split = sqrt(before) / (sqrt(before) + sqrt(after) + 1e-6);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSeconds * 7.13);
    vec3 light = vec3(0.0);
    float through = 1.0;
    for (int i = 0; i < STEPS; i++) {
      float share = (float(i) + grain) / float(STEPS);
      float isPast = step(split, share);
      float reach = isPast > 0.5 ? (share - split) / (1.0 - split + 1e-6) : (split - share) / (split + 1e-6);
      float room = mix(before, after, isPast);
      float width = room * (0.3 + 1.4 * reach) / (mix(split, 1.0 - split, isPast) + 1e-6) / float(STEPS);
      vec3 p = uEye + way * (middle + (isPast * 2.0 - 1.0) * room * reach * (0.3 + 0.7 * reach));
      float s = -p.y;
      float R = radiusAt(s);
      float r = length(p.xz) / R;
      if (r > 1.6) continue;
      float pace = uSeconds * mix(5.0, 1.6, uThin);
      vec2 streak = texture(uNoise, vec3(p.xz / (R * 2.6) + 0.5, s / (uRadius * 16.0) - pace)).rg;
      vec2 thread = texture(uNoise, vec3(p.xz / (R * 0.95), s / (uRadius * 13.0) - pace * 1.23)).rg;
      streak.r = clamp(streak.r * 0.62 + thread.r * 0.62 - 0.12, 0.0, 1.0);
      float puff = texture(uNoise, vec3(p.xz / (R * 5.0), s / (uRadius * 6.0) - pace * 1.7)).g;
      float edge = 1.0 + (puff - 0.5) * 0.75 * smoothstep(0.0, uRadius * 9.0, s) * (1.0 - 0.6 * uThin);
      float column = exp(-pow(r / edge, 3.0) * 2.6);
      float turn = atan(p.x, p.z);
      float near = min(jets(p, s, turn, uRings[0], uBurning.x), min(jets(p, s, turn, uRings[1], uBurning.y), jets(p, s, turn, uRings[2], uBurning.z)));
      // Each jet breaks up on its own way down
      float torn = texture(uNoise, vec3(p.xz / 2.3, s / 7.0 - pace * 2.1)).g;
      near *= 1.0 + (torn - 0.45) * 0.9 * smoothstep(0.5, 9.0, s);
      float jet = exp(-near * near * 1.9);
      // The jets run into each other after a while
      float merged = smoothstep(uRadius * 1.6, uRadius * 7.0, s);
      float diamonds = 1.0 + uDiamonds * jet * exp(-s / 16.0) * (3.4 * pow(0.5 + 0.5 * cos(s * 2.5), 5.0) - 0.62);
      float gas = mix(jet * (0.55 + 0.75 * torn) * 1.25 * diamonds, column * (0.22 + 1.5 * streak.r * streak.r), merged);
      float left = 1.0 - smoothstep(0.2, 1.0, (s + (puff - 0.5) * uLength * 0.14) / uLength);
      left *= left;
      float spread = pow(uRadius / R, mix(1.0, 1.35, uThin));
      gas *= left * spread * smoothstep(0.0, uSoftEnd, p.y - uFloor);

      // Methane burns violet; where it is hottest and thickest it shines white
      float hot = mix(jet * (0.42 + 0.5 * torn) * diamonds, column * smoothstep(0.18, 0.85, streak.r), merged) * (0.55 + 0.45 * left);
      vec3 colour = mix(vec3(0.30, 0.18, 0.235), vec3(0.80, 0.53, 0.68), smoothstep(0.05, 0.45, hot));
      colour = mix(colour, vec3(2.6, 2.1, 2.5), smoothstep(0.36, 0.95, hot));
      // Where it meets the air the last fuel burns yellow
      colour = mix(colour, vec3(0.95, 0.42, 0.14), smoothstep(0.6, 1.2, r) * 0.6 * (1.0 - uThin) * (1.0 - smoothstep(0.0, uLength * 0.5, s)));
      // The gas cools down as it mixes with the air
      colour = mix(colour, colour * vec3(1.02, 0.72, 0.60), (1.0 - left) * (1.0 - uThin) * 0.8);
      vec3 faint = mix(vec3(0.42, 0.50, 0.95), vec3(0.98, 0.82, 0.90), exp(-r * r * 5.0) * exp(-s / (uRadius * 14.0)));
      colour = mix(colour, faint, uThin * (1.0 - 0.8 * jet * (1.0 - merged)));

      float a1 = 1.0 - exp(-gas * uPower * width / uRadius * mix(1.05, 0.42, uThin));
      // Fire shines through itself, or its cooler rim would hide the hot gas inside
      light += mix(1.0, through, 0.45) * a1 * colour;
      through *= 1.0 - a1;
      if (through < 0.004) break;
    }
    float cover = 1.0 - through;
    // Hot gas shines more than it hides
    gl_FragColor = vec4(light * mix(1.12, 1.0, cover) * uBright, cover * mix(0.82, 0.55, uThin));
  }`;

export interface Flame {
  /** Engines that burn. */
  engines: number;
  throttle: number;
  /** Air pressure around it, 1 = at sea level. */
  pressure: number;
  /** Against the air stream, m/s: it pushes the flame back. */
  headwind: number;
  /** Metres from the engines to what stops the flame, along it. */
  room: number;
  /** How much brighter than sunlit white paper it is, where the camera measures light. */
  bright: number;
}

const FULL_LENGTH = 270; // metres, of 33 engines at sea level

export class Exhaust {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly rings: EngineRing[];
  private readonly all: number;

  /** @param steps along each line of sight: more look smoother, fewer are faster */
  constructor(rings: EngineRing[], steps: number) {
    this.rings = rings;
    this.all = rings.reduce((sum, { count }) => sum + count, 0);
    const three = [0, 1, 2].map(k => rings[k]);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { STEPS: steps },
      uniforms: {
        uNoise: { value: noiseTexture() }, uEye: { value: new THREE.Vector3() }, uWidest: { value: 1 }, uLength: { value: 1 }, uSeconds: { value: 0 }, uPower: { value: 1 },
        uBright: { value: 1 }, ...solidView, uRadius: { value: 1 }, uOpen: { value: 0 }, uBend: { value: 1 }, uThin: { value: 0 }, uFloor: { value: -1e9 }, uSoftEnd: { value: 1 }, uDiamonds: { value: 0 },
        uRings: { value: three.map(ring => new THREE.Vector3(ring?.count ?? 1, ring?.radius ?? 0, ring?.exit ?? 0)) }, uBurning: { value: new THREE.Vector3() },
      },
      transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const hull = new THREE.CylinderGeometry(1, 1, 1, 28, 1).translate(0, -0.5, 0);
    this.mesh = new THREE.Mesh(hull, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.layers.set(FIRE_LAYER);
    this.mesh.onBeforeRender = (_, __, camera) => this.lookFrom(camera);
  }

  private lookFrom(camera: THREE.Camera): void {
    const { uEye, uWidest, uLength } = this.mesh.material.uniforms;
    this.mesh.worldToLocal(uEye.value.setFromMatrixPosition(camera.matrixWorld));
    const { x, y, z } = uEye.value;
    // From inside, its near walls are behind the camera
    const isInside = Math.hypot(x, z) < uWidest.value * 1.02 + 1 && y < 1 && y > -uLength.value - 1;
    this.mesh.material.side = isInside ? THREE.BackSide : THREE.FrontSide;
    this.mesh.material.depthTest = !isInside;
  }

  show({ engines, throttle, pressure, headwind, room, bright }: Flame, seconds: number): void {
    const isLit = engines > 0 && throttle > 0.01;
    this.mesh.visible = isLit;
    if (!isLit) return;
    const { uniforms } = this.mesh.material;
    let left = engines;
    let outermost = this.rings[0];
    this.rings.forEach((ring, k) => {
      const burning = Math.min(ring.count, left);
      left -= burning;
      uniforms.uBurning.value.setComponent(k, burning / ring.count);
      if (burning > 0) outermost = ring;
    });
    const radius = outermost.radius + outermost.exit;
    const thin = THREE.MathUtils.clamp(-Math.log10(Math.max(pressure, 1e-5)) / 3.2, 0, 1);
    const open = Math.min(24, 0.16 + 1.15 * (Math.max(pressure, 1e-9) ** -0.31 - 1));
    const size = Math.sqrt(engines / this.all) * Math.sqrt(this.all / 33);
    const againstWind = 1 / (1 + headwind / 130);
    const length = (FULL_LENGTH * (0.25 + 0.75 * size) * (0.45 + 0.55 * throttle) * againstWind) * (1 + 1.6 * thin);
    uniforms.uRadius.value = radius;
    uniforms.uOpen.value = open;
    uniforms.uBend.value = radius * (3 + open * 1.1);
    uniforms.uThin.value = thin;
    uniforms.uLength.value = length;
    uniforms.uWidest.value = radius * (1 + open) * 1.5 + length * 0.006;
    uniforms.uFloor.value = -room;
    uniforms.uSoftEnd.value = Math.min(16, 0.5 + room * 0.3);
    uniforms.uPower.value = (0.55 + 0.6 * throttle) * THREE.MathUtils.lerp(1, 0.85, thin);
    uniforms.uDiamonds.value = engines <= 5 ? 1 - thin : 0.75 * (1 - thin);
    uniforms.uSeconds.value = seconds;
    uniforms.uBright.value = bright;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
