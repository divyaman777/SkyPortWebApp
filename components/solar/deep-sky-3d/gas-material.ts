/** How the parts of a nebula are drawn: its haze and dust along each line of sight, and the surfaces that carry its detail. */

import * as THREE from 'three';
import { DUST_SCALE, GLOW_SCALE, TILES, type GasShape, type GasVolume, type ShellShape } from './gas-volume';

/** Dust and glow at a point in the nebula's own axes, and how clear the view is from there to the camera. */
export const CLOUD_LOOKUP = /* glsl */ `
  uniform sampler3D uVolume;
  uniform vec3 uHalf; // half the size of the box around the cloud
  uniform vec3 uEye;  // the camera, in the nebula's own axes
  vec2 cloudAt(vec3 p) { return texture(uVolume, p / uHalf * 0.5 + 0.5).rg * vec2(${DUST_SCALE}.0, ${GLOW_SCALE}.0); }
  float clearView(vec3 from) {
    vec3 way = uEye - from;
    vec3 a = (-uHalf - from) / way, b = (uHalf - from) / way;
    vec3 near = min(a, b), far = max(a, b);
    float start = max(0.0, max(near.x, max(near.y, near.z)));
    float end = min(1.0, min(far.x, min(far.y, far.z)));
    if (end <= start) return 1.0;
    float dark = 0.0;
    for (int k = 0; k < 24; k++) dark += cloudAt(from + way * mix(start, end, (float(k) + 0.5) / 24.0)).r;
    return exp(-dark / 24.0 * (end - start) * length(way));
  }
`;

/** A photo has corners, a nebula does not. */
const EDGE = /* glsl */ `
  uniform float uFade;
  float edge(vec2 place) { return 1.0 - smoothstep(uFade, 1.0, length(pow(abs(place), vec2(1.25)))); }
`;

// ─── Haze and dust ───────────────────────────────────────────

const HAZE_VERTEX = /* glsl */ `
  varying vec3 vPlace;
  void main() {
    vPlace = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HAZE_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  ${CLOUD_LOOKUP} ${EDGE} ${TILES}
  uniform sampler2D uVeil;
  uniform float uSteps;
  varying vec3 vPlace;

  float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  void main() {
    vec3 ray = normalize(vPlace - uEye);
    vec3 a = (-uHalf - uEye) / ray, b = (uHalf - uEye) / ray;
    vec3 near = min(a, b), far = max(a, b);
    float start = max(0.0, max(near.x, max(near.y, near.z)));
    float end = min(far.x, min(far.y, far.z));
    if (end <= start) discard;

    float stride = (end - start) / uSteps;
    float t = start + stride * dither(gl_FragCoord.xy);
    vec3 sum = vec3(0.0);
    float clear = 1.0;
    for (int i = 0; i < 128; i++) {
      if (t > end || clear < 0.01) break;
      vec3 p = uEye + ray * t;
      vec2 here = cloudAt(p);
      float passed = exp(-here.r * stride);
      if (here.g > 0.01) {
        vec2 place = p.xy / uHalf.xy;
        vec2 uv = place * 0.5 + 0.5;
        sum += fromSrgb(tile(3.0, uv)) / max(0.15, texture2D(uVeil, uv).b) * (here.g * stride * clear * edge(place) * 0.5 * (1.0 + passed));
      }
      clear *= passed;
      t += stride;
    }
    gl_FragColor = vec4(sum, 1.0 - clear);
  }
`;

// ─── Detail ──────────────────────────────────────────────────

/** Common to flat sheets and shells: where a point of the surface is and which way it faces. */
const DETAIL_VERTEX_END = /* glsl */ `
    vPlace = place;
    vClear = clearView(place);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;

const SHEET_VERTEX = /* glsl */ `
  precision highp sampler3D;
  ${CLOUD_LOOKUP}
  uniform sampler2D uReliefMap;
  uniform float uIsBack;
  varying vec3 vPlace;
  varying float vClear;
  void main() {
    vec4 relief = texture2D(uReliefMap, uv);
    vec3 place = vec3(position.xy * uHalf.xy, mix(relief.r, relief.g, uIsBack));
  ${DETAIL_VERTEX_END}
`;

const SHELL_VERTEX = /* glsl */ `
  precision highp sampler3D;
  ${CLOUD_LOOKUP}
  uniform sampler2D uReliefMap;
  uniform mat4 uShell; // from the unit ball to the ellipsoid
  uniform vec3 uCentre;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying float vClear;
  void main() {
    vec3 smoothPlace = (uShell * vec4(position, 1.0)).xyz;
    float fold = texture2D(uReliefMap, smoothPlace.xy / uHalf.xy * 0.5 + 0.5).a;
    vec3 place = uCentre + (smoothPlace - uCentre) * (1.0 + fold * 0.8);
    vNormal = normalize(mat3(transpose(inverse(uShell))) * position);
  ${DETAIL_VERTEX_END}
`;

const detailFragment = (isShell: boolean) => /* glsl */ `
  precision highp float;
  ${EDGE} ${TILES}
  uniform sampler2D uGas;
  uniform sampler2D uVeil;
  uniform sampler2D uReliefMap;
  uniform vec3 uHalf;
  uniform vec3 uEye;
  uniform float uIsBack;
  uniform float uShare;
  varying vec3 vPlace;
  varying float vClear;
  ${isShell ? 'varying vec3 vNormal;' : ''}

  void main() {
    vec2 place = vPlace.xy / uHalf.xy;
    vec2 uv = place * 0.5 + 0.5;
    if (max(abs(place.x), abs(place.y)) > 1.0) discard;
    vec4 relief = texture2D(uReliefMap, uv);
    ${isShell ? `
    vec3 facing = normalize(vNormal);
    float isBack = step(facing.z, 0.0);
    float share = uShare * 0.5;` : `
    vec2 gap = 1.5 / vec2(textureSize(uReliefMap, 0));
    vec4 dx = texture2D(uReliefMap, uv + vec2(gap.x, 0.0)) - texture2D(uReliefMap, uv - vec2(gap.x, 0.0));
    vec4 dy = texture2D(uReliefMap, uv + vec2(0.0, gap.y)) - texture2D(uReliefMap, uv - vec2(0.0, gap.y));
    vec2 slope = mix(vec2(dx.r, dy.r), vec2(dx.g, dy.g), uIsBack) / (gap * 4.0 * uHalf.xy);
    vec3 facing = normalize(vec3(-slope, 1.0));
    float isBack = uIsBack;
    float share = mix(relief.b, 1.0 - relief.b, uIsBack);`}

    // Thin gas looks brighter the more slanting it is seen, because there is more of it along the way
    float towardsEarth = max(abs(facing.z), 0.12);
    float towardsEye = max(abs(dot(facing, normalize(uEye - vPlace))), 0.16);
    float slant = min(towardsEarth / towardsEye, 2.6);

    vec3 photo = texture2D(uGas, uv).rgb;
    vec3 haze = fromSrgb(tile(3.0, uv));
    vec4 veil = texture2D(uVeil, uv);
    float clear = max(mix(veil.r, veil.g, isBack), 0.02);
    // Behind a dark cloud the photo shows nothing: there, the gas around it is continued
    vec3 behind = max(fromSrgb(tile(2.0, uv)) - haze, 0.0);
    vec3 detail = mix(behind, max(photo - haze * veil.b, 0.0) / clear, smoothstep(0.35, 0.8, clear));
    gl_FragColor = vec4(detail * share * slant * vClear * edge(place), 1.0);
  }
`;

const ADDED = { blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };

const sharedUniforms = (gas: THREE.Texture, shape: THREE.Texture, parts: GasVolume, form: GasShape, eye: THREE.Vector3) => ({
  uGas: { value: gas }, uShape: { value: shape }, uDepth: { value: form.depth }, uVolume: { value: parts.volume.texture },
  uVeil: { value: parts.veil.texture }, uReliefMap: { value: parts.relief.texture }, uFade: { value: form.fade },
  uHalf: { value: new THREE.Vector3(1, form.aspect, form.depth) }, uEye: { value: eye },
});

export type GasUniforms = ReturnType<typeof sharedUniforms>;
export { sharedUniforms };

export const createHazeMaterial = (shared: GasUniforms, steps: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: HAZE_VERTEX, fragmentShader: HAZE_FRAGMENT, uniforms: { ...shared, uSteps: { value: steps } },
    side: THREE.BackSide, // so that it is still there when the camera is inside
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });

export const createSheetMaterial = (shared: GasUniforms, isBack: boolean): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: SHEET_VERTEX, fragmentShader: detailFragment(false), uniforms: { ...shared, uIsBack: { value: isBack ? 1 : 0 }, uShare: { value: 1 } }, ...ADDED,
  });

export function shellMatrix({ centre, axes, turn, tilt }: ShellShape): THREE.Matrix4 {
  const [turned, leaning] = [THREE.MathUtils.degToRad(turn), THREE.MathUtils.degToRad(tilt)];
  return new THREE.Matrix4().makeTranslation(...centre)
    .multiply(new THREE.Matrix4().makeRotationZ(turned))
    .multiply(new THREE.Matrix4().makeRotationY(leaning))
    .multiply(new THREE.Matrix4().makeScale(...axes));
}

export const createShellMaterial = (shared: GasUniforms, shell: ShellShape): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: SHELL_VERTEX, fragmentShader: detailFragment(true),
    uniforms: { ...shared, uIsBack: { value: 0 }, uShare: { value: 1 }, uShell: { value: shellMatrix(shell) }, uCentre: { value: new THREE.Vector3(...shell.centre) } }, ...ADDED,
  });
