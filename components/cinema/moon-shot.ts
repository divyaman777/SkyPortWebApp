/**
 * moon-shot.ts
 *
 * The Moon as it stands in the sky tonight, but from close by: its true phase,
 * its measured mountains, and the shadows they cast at this hour. The dark part
 * is lit by the Earth. One unit is the Moon's radius.
 */

import * as THREE from 'three';
import { toSceneAxes } from '@/components/solar/solar-frame';
import { loadMap } from '@/components/solar/world-maps';
import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { equatorToEcliptic, positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import { placeInPicture, sameWidth } from './stage';
import { createStars } from './stars';

const HALF_SPAN = 100; // degrees of longitude in the pictures of scripts/build-near-side.mjs
const RELIEF = ['slope-east', 'slope-north', 'horizon-east', 'horizon-west'] as const;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vUp;
  varying vec3 vToEye;
  void main() {
    vUv = uv;
    vUp = position;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vToEye = cameraPosition - place.xyz;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uColour, uSlopeEast, uSlopeNorth, uHorizonEast, uHorizonWest;
  uniform vec3 uSun;      // on the Moon's axes: x to longitude 0, y north
  uniform vec3 uEarth;
  uniform mat3 uToMoon;
  uniform float uSunlight, uEarthshine;
  varying vec2 vUv;
  varying vec3 vUp;
  varying vec3 vToEye;
  const float EIGHTH_TURN = 0.7853982;
  const float SUN_RADIUS = 0.00465;

  /** The lunar-Lambert law; the share of dust that hides its own relief follows McEwen 1991, Icarus 92, 298. */
  float shadeOf(vec3 normal, vec3 light, vec3 eye) {
    float toLight = max(0.0, dot(normal, light));
    float toEye = max(0.02, dot(normal, eye));
    float phase = degrees(acos(clamp(dot(eye, light), -1.0, 1.0)));
    float dust = clamp(1.0 + phase * (-0.019 + phase * (2.42e-4 - phase * 1.46e-6)), 0.0, 1.0);
    return dust * 2.0 * toLight / (toLight + toEye) + (1.0 - dust) * toLight;
  }

  void main() {
    vec3 up = normalize(vUp);
    vec3 east = normalize(vec3(up.z, 0.0, -up.x));
    vec3 north = cross(up, east);
    vec2 at = vec2((vUv.x - 0.5) * 360.0 / ${(2 * HALF_SPAN).toFixed(1)} + 0.5, vUv.y);
    vec2 slope = vec2(texture2D(uSlopeEast, at).r, texture2D(uSlopeNorth, at).r) * 2.0 - 1.0;
    float covered = step(0.0, at.x) * step(at.x, 1.0);
    slope *= covered;
    vec3 normal = normalize(up * sqrt(max(0.05, 1.0 - dot(slope, slope))) - east * slope.x - north * slope.y);
    vec3 eye = normalize(uToMoon * vToEye);

    float fromEast = step(0.0, dot(east, uSun));
    float horizon = mix(texture2D(uHorizonWest, at).r, texture2D(uHorizonEast, at).r, fromEast) * covered;
    float height = asin(clamp(dot(up, uSun), -1.0, 1.0));
    float open = smoothstep(-SUN_RADIUS, SUN_RADIUS * 2.5, height - horizon * horizon * EIGHTH_TURN);

    // The map is printed flat; this gives back the difference between seas and highlands
    vec3 ground = pow(texture2D(uColour, vUv).rgb, vec3(1.25));
    vec3 light = vec3(uSunlight) * shadeOf(normal, uSun, eye) * open + vec3(0.62, 0.78, 1.0) * uEarthshine * shadeOf(normal, uEarth, eye);
    gl_FragColor = vec4(ground * light, 1.0);
  }
`;

export interface MoonView {
  /** From its middle, in its radii. */
  distance: number;
  /** From top to bottom of a story, degrees. */
  fov: number;
  /** Where its middle stands, in half widths of the picture from its own middle. */
  offset: { x: number; y: number };
  /** Where up is for whoever looks at it, on J2000 axes: the Moon stands on its side when it rises. */
  zenith: Vec3;
  earthshine: number;
}

const onScene = (v: Vec3): Vec3 => toSceneAxes(equatorToEcliptic(v), new THREE.Vector3()).toArray() as Vec3;

/** How much of it is lit, and in which direction of the picture the Sun is. */
export function moonPhaseAt(days: number, zenith: Vec3): { lit: number; towardsSun: { x: number; y: number } } {
  const moon = positionOf('moon', days)!;
  const earth = positionOf('earth', days)!;
  const sun = toSceneAxes(moon.map(x => -x) as Vec3, new THREE.Vector3()).normalize();
  const toEarth = toSceneAxes([earth[0] - moon[0], earth[1] - moon[1], earth[2] - moon[2]], new THREE.Vector3()).normalize();
  const x = new THREE.Vector3(...onScene(zenith)).cross(toEarth).normalize();
  const y = new THREE.Vector3().crossVectors(toEarth, x);
  const [right, up] = [sun.dot(x), sun.dot(y)];
  const size = Math.hypot(right, up) || 1;
  return { lit: (1 + sun.dot(toEarth)) / 2, towardsSun: { x: right / size, y: up / size } };
}

export class MoonShot {
  private readonly scene = new THREE.Scene();
  private readonly sky = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private constructor(private readonly gl: THREE.WebGLRenderer, private readonly material: THREE.ShaderMaterial, stars: THREE.Points, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.01, 100);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 256, 160), material);
    globe.matrixAutoUpdate = false;
    this.scene.add(globe);
    this.sky.add(stars);
  }

  static async open(gl: THREE.WebGLRenderer, catalogue: Float32Array, aspect: number): Promise<MoonShot> {
    const anisotropy = gl.capabilities.getMaxAnisotropy();
    const loader = new THREE.TextureLoader();
    const [colour, ...relief] = await Promise.all([loadMap(getBody('moon')!.map!, anisotropy), ...RELIEF.map(name => loader.loadAsync(`/textures/cinema/moon-${name}.webp`))]);
    relief.forEach(texture => { texture.anisotropy = anisotropy; });
    const [slopeEast, slopeNorth, horizonEast, horizonWest] = relief.map(value => ({ value }));
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: {
        uColour: { value: colour }, uSlopeEast: slopeEast, uSlopeNorth: slopeNorth, uHorizonEast: horizonEast, uHorizonWest: horizonWest,
        uSun: { value: new THREE.Vector3() }, uEarth: { value: new THREE.Vector3() }, uToMoon: { value: new THREE.Matrix3() }, uSunlight: { value: 2.4 }, uEarthshine: { value: 0 },
      },
    });
    return new MoonShot(gl, material, createStars(catalogue, onScene, 5, 0.9), aspect);
  }

  draw(days: number, { distance, fov, offset, zenith, earthshine }: MoonView, behind?: () => void): void {
    const moon = positionOf('moon', days)!;
    const earth = positionOf('earth', days)!;
    const sun = toSceneAxes(moon.map(x => -x) as Vec3, new THREE.Vector3()).normalize();
    const toEarth = toSceneAxes([earth[0] - moon[0], earth[1] - moon[1], earth[2] - moon[2]], new THREE.Vector3()).normalize();
    const axes = axesOf(getBody('moon')!, days);
    const north = toSceneAxes(axes.north, new THREE.Vector3()).normalize();
    const prime = toSceneAxes(axes.prime, new THREE.Vector3()).normalize();
    // Three.js wraps its maps with longitude 0 at x and east towards -z
    const turn = new THREE.Matrix4().makeBasis(prime, north, new THREE.Vector3().crossVectors(prime, north));
    const { uSun, uEarth, uToMoon, uEarthshine } = this.material.uniforms;
    const back = turn.clone().transpose();
    uToMoon.value.setFromMatrix4(back);
    uSun.value.copy(sun).applyMatrix4(back);
    uEarth.value.copy(toEarth).applyMatrix4(back);
    uEarthshine.value = earthshine;

    const x = new THREE.Vector3(...onScene(zenith)).cross(toEarth).normalize();
    const y = new THREE.Vector3().crossVectors(toEarth, x);
    const aim = placeInPicture(offset, fov);
    this.camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, toEarth))
      .multiply(new THREE.Quaternion().setFromUnitVectors(aim, new THREE.Vector3(0, 0, -1)));
    this.camera.fov = sameWidth(fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    this.gl.render(this.sky, this.camera);
    behind?.();
    this.gl.clearDepth();
    this.camera.position.copy(toEarth).multiplyScalar(distance);
    this.camera.updateMatrixWorld(true);
    const [globe] = this.scene.children;
    globe.matrix.copy(turn);
    globe.matrixWorldNeedsUpdate = true;
    this.gl.render(this.scene, this.camera);
  }

  close(): void {
    RELIEF.forEach((_, k) => this.material.uniforms[['uSlopeEast', 'uSlopeNorth', 'uHorizonEast', 'uHorizonWest'][k]].value.dispose());
    [this.sky, this.scene].forEach(scene => scene.traverse(part => {
      if (!(part instanceof THREE.Mesh || part instanceof THREE.Points)) return;
      part.geometry.dispose();
      (part.material as THREE.Material).dispose();
    }));
  }
}
