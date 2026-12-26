'use client';

/** Sunlight, and the light and reflections spacecraft get from Earth. */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isOverview, getView, useView } from '@/lib/view-store';
import { OVERVIEW_EXPOSURE } from './earth-glsl';
import { frameState } from './frame-state';

const EARTHSHINE = 1.3;
const NIGHT_EARTHSHINE = 0.4; // moonlit clouds, cities and airglow, as a long exposure shows them
/** Far from Earth nothing fills the shadows; a camera would expose for them. */
const DEEP_SPACE_FILL = 1.2;
const LOW_ORBIT_EDGE = 3; // scene units from Earth's centre
const HIGH_ORBIT_EDGE = 8;
/** From outside, models must stay readable whichever way they face. */
const OVERVIEW_FILL = 1.3;

/** Like a camera's: stop down over the bright day side when close to it. */
const EXPOSURE = { overview: OVERVIEW_EXPOSURE, sunlitEarth: 0.46, dark: 1, holo: 1 };
/** Exposure for someone looking up from the ground, by the sine of the Sun's height. */
const skyExposure = (sunHeight: number): number => {
  const dusk = THREE.MathUtils.lerp(1, 2.8, THREE.MathUtils.smoothstep(sunHeight, -0.22, 0));
  return THREE.MathUtils.lerp(dusk, 1.5, THREE.MathUtils.smoothstep(sunHeight, 0, 0.25));
};
const ADAPT_RATE = 1.6; // per second

const DOWN = new THREE.Vector3(0, -1, 0);
const nadir = new THREE.Vector3();
const toNadir = new THREE.Quaternion();

/** How much of the sky Earth fills, and how bright the rest is. */
interface Surroundings {
  /** Sine of the horizon's height as the spacecraft sees it; -1 = Earth is a dot. */
  horizon: number;
  sky: number;
}
const LOW_ORBIT_SURROUNDINGS: Surroundings = { horizon: -0.33, sky: 0.02 };
/** Earth is a small disc; the Milky Way is all there is to reflect. */
export const HIGH_ORBIT_SURROUNDINGS: Surroundings = { horizon: -0.985, sky: 0.22 };

/**
 * What a spacecraft sees around it, for its reflections: clouds over a dark
 * ocean below, the thin bright limb, and dark sky above.
 */
export function createSurroundings(renderer: THREE.WebGLRenderer, { horizon, sky }: Surroundings): THREE.WebGLRenderTarget {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uHorizon: { value: horizon }, uSky: { value: sky } },
    vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uHorizon;
      uniform float uSky;
      varying vec3 vDirection;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDirection);
        float earth = 1.0 - smoothstep(uHorizon - 0.03, uHorizon + 0.01, d.y);
        vec2 ground = d.xz / max(0.15, -d.y);
        float cloud = noise(ground * 1.6 + 3.0) * 0.55 + noise(ground * 4.1) * 0.3 + noise(ground * 9.0) * 0.15;
        vec3 surface = mix(vec3(0.07, 0.17, 0.36), vec3(1.05, 1.08, 1.12), smoothstep(0.42, 0.66, cloud));
        surface = mix(surface, vec3(0.55, 0.72, 1.0), smoothstep(uHorizon - 0.29, uHorizon - 0.03, d.y) * 0.6);
        float limb = exp(-pow((d.y - uHorizon) * 22.0, 2.0));
        float galaxy = exp(-pow(dot(d, vec3(0.48, 0.6, 0.64)) * 2.6, 2.0));
        gl_FragColor = vec4(surface * earth + vec3(0.35, 0.65, 1.3) * limb + uSky * (0.45 + 1.6 * galaxy), 1.0);
      }`,
  });
  const geometry = new THREE.SphereGeometry(5, 64, 48);
  scene.add(new THREE.Mesh(geometry, material));
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.01);
  generator.dispose();
  geometry.dispose();
  material.dispose();
  return target;
}

// ─── The spacecraft's shadow on itself ───────────────────────
const SHADOW_MAP_SIZE = 2048;
let sunLight: THREE.DirectionalLight | null = null;

/** Aim the Sun's shadow map at the spacecraft in view. Call it every frame it applies. */
export function castSunShadowOn(centre: THREE.Vector3, span: number): void {
  if (!sunLight) return;
  const reach = span * 0.75;
  sunLight.target.position.copy(centre);
  sunLight.position.copy(frameState.sunDirection).multiplyScalar(reach * 3).add(centre);
  sunLight.target.updateMatrixWorld();
  const { shadow } = sunLight;
  const { camera } = shadow;
  camera.left = camera.bottom = -reach;
  camera.right = camera.top = reach;
  camera.near = reach;
  camera.far = reach * 5;
  camera.updateProjectionMatrix();
  shadow.normalBias = (reach / SHADOW_MAP_SIZE) * 3;
  shadow.needsUpdate = true;
}

/** Plain sunlight on everything, from far away. */
function resetSun(light: THREE.DirectionalLight): void {
  light.position.copy(frameState.sunDirection).multiplyScalar(60);
  light.target.position.set(0, 0, 0);
  light.target.updateMatrixWorld();
}

export function Lights() {
  const { gl, scene } = useThree();
  const { earthStyle } = useView();
  const isReal = earthStyle === 'real';

  const surroundings = useRef<{ low: THREE.WebGLRenderTarget; high: THREE.WebGLRenderTarget } | null>(null);

  useEffect(() => {
    const low = createSurroundings(gl, LOW_ORBIT_SURROUNDINGS);
    const high = createSurroundings(gl, HIGH_ORBIT_SURROUNDINGS);
    surroundings.current = { low, high };
    scene.environment = low.texture;
    return () => {
      scene.environment = null;
      surroundings.current = null;
      low.dispose();
      high.dispose();
    };
  }, [gl, scene]);

  useFrame(({ camera }, delta) => {
    if (sunLight) resetSun(sunLight); // the spacecraft in view re-aims it later in the frame

    nadir.copy(camera.position).normalize().negate();
    scene.environmentRotation.setFromQuaternion(toNadir.setFromUnitVectors(DOWN, nadir));
    const dayBelow = Math.max(0, -nadir.dot(frameState.sunDirection));
    const isHigh = !isOverview(getView().cameraMode) && camera.position.length() > HIGH_ORBIT_EDGE;
    if (surroundings.current) scene.environment = surroundings.current[isHigh ? 'high' : 'low'].texture;
    scene.environmentIntensity = isOverview(getView().cameraMode)
      ? OVERVIEW_FILL
      : THREE.MathUtils.lerp(
          NIGHT_EARTHSHINE + EARTHSHINE * dayBelow,
          DEEP_SPACE_FILL,
          THREE.MathUtils.smoothstep(camera.position.length(), LOW_ORBIT_EDGE, HIGH_ORBIT_EDGE),
        );

    const { cameraMode } = getView();
    const isClose = 1 - THREE.MathUtils.smoothstep(camera.position.length(), 2.3, 6);
    const day = isClose * THREE.MathUtils.smoothstep(dayBelow, 0, 0.25);
    const exposure = !isReal ? EXPOSURE.holo
      : cameraMode === 'sky' ? skyExposure(-nadir.dot(frameState.sunDirection))
      : isOverview(cameraMode) ? EXPOSURE.overview
      : THREE.MathUtils.lerp(EXPOSURE.dark, EXPOSURE.sunlitEarth, day);
    gl.toneMappingExposure = THREE.MathUtils.damp(gl.toneMappingExposure, exposure, ADAPT_RATE, delta);
  });

  return (
    <>
      <directionalLight
        ref={light => { sunLight = light; }}
        intensity={isReal ? 2.8 : 2.0}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-autoUpdate={false}
        shadow-bias={-0.0004}
      />
      {/* Fills so the unlit side stays readable */}
      <ambientLight intensity={isReal ? 0.14 : 0.3} />
      {!isReal && <directionalLight position={[-5, -3, -5]} intensity={0.2} color="#4488cc" />}
    </>
  );
}
