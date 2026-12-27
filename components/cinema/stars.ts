/**
 * stars.ts
 *
 * The real sky behind a scene: the stars of the catalogue as points of light,
 * and the glow of the Milky Way.
 */

import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { starColor } from '@/lib/star-color';

/** From the axes of the catalogue, J2000 equator, to those of a scene. */
export type ToScene = (v: Vec3) => Vec3;

const STAR_VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float magnitude;
  uniform float uSize;
  uniform float uPower;
  varying vec3 vColor;
  void main() {
    float light = pow(10.0, -0.4 * (magnitude - 3.0));
    vColor = tint * uPower * min(light, 40.0);
    gl_PointSize = uSize * (1.0 + 0.55 * smoothstep(3.5, -1.0, magnitude));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * exp(-5.0 * r * r) * step(r, 1.0), 1.0);
  }
`;

const STAR_STRIDE = 5; // x, y, z on J2000 axes, magnitude, B-V

/** The stars of the catalogue as points of light. */
export function createStars(catalogue: Float32Array, toScene: ToScene, size: number, power: number): THREE.Points {
  const count = catalogue.length / STAR_STRIDE;
  const [positions, tints, magnitudes] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [x, y, z, magnitude, bv] = catalogue.subarray(i * STAR_STRIDE, (i + 1) * STAR_STRIDE);
    positions.set(toScene([x, y, z]), i * 3);
    color.setRGB(...starColor(bv), THREE.SRGBColorSpace).toArray(tints, i * 3);
    magnitudes[i] = magnitude;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('magnitude', new THREE.BufferAttribute(magnitudes, 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, uniforms: { uSize: { value: size }, uPower: { value: power } },
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  }));
  points.frustumCulled = false;
  return points;
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() { vDirection = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); }
`;
const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;     // the whole sky by right ascension and declination
  uniform mat3 uToEquator;
  uniform float uPower;
  uniform float uContrast;
  varying vec3 vDirection;
  const float PI = 3.14159265;
  void main() {
    vec3 d = normalize(uToEquator * vDirection);
    float turn = atan(d.y, d.x) / (2.0 * PI);
    // Two ways to count around the sky, so that there is no seam where one of them jumps
    float a = fract(0.5 - turn), b = fract(1.0 - turn) - 0.5;
    float u = fwidth(a) < fwidth(b) + 0.01 ? a : b; // not at random where both will do: the map would blur
    vec3 light = texture2D(uMap, vec2(u, asin(clamp(d.z, -1.0, 1.0)) / PI + 0.5)).rgb;
    gl_FragColor = vec4(pow(light, vec3(uContrast)) * uPower, 1.0);
  }
`;

export function createMilkyWay(map: THREE.Texture, toScene: ToScene, power: number, contrast = 1.15): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  // Its inverse, because it only turns: rows in place of columns
  const [x, y, z] = [toScene([1, 0, 0]), toScene([0, 1, 0]), toScene([0, 0, 1])];
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { uMap: { value: map }, uToEquator: { value: new THREE.Matrix3().set(...x, ...y, ...z) }, uPower: { value: power }, uContrast: { value: contrast } },
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
