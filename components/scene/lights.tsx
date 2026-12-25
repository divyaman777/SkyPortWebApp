'use client';

/** Sunlight, and the light and reflections spacecraft get from Earth. */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isOverview, getView, useView } from '@/lib/view-store';
import { frameState } from './frame-state';

const EARTHSHINE = 1.1;
const NIGHT_EARTHSHINE = 0.1; // moonlit clouds, cities, airglow
/** From outside, models must stay readable whichever way they face. */
const OVERVIEW_FILL = 1.3;

/** Like a camera's: stop down over the bright day side when close to it. */
const EXPOSURE = { overview: 0.85, sunlitEarth: 0.42, dark: 1, holo: 1 };
/** Exposure for someone looking up from the ground, by the sine of the Sun's height. */
const skyExposure = (sunHeight: number): number => {
  const dusk = THREE.MathUtils.lerp(1, 2.8, THREE.MathUtils.smoothstep(sunHeight, -0.22, 0));
  return THREE.MathUtils.lerp(dusk, 1.5, THREE.MathUtils.smoothstep(sunHeight, 0, 0.25));
};
const ADAPT_RATE = 1.6; // per second

const DOWN = new THREE.Vector3(0, -1, 0);
const nadir = new THREE.Vector3();
const toNadir = new THREE.Quaternion();

/** What a spacecraft sees around it: Earth below, black sky above. */
function createSurroundings(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying float vHeight; void main() { vHeight = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying float vHeight;
      void main() {
        float earth = 1.0 - smoothstep(-0.42, -0.28, vHeight);
        float limb = exp(-pow((vHeight + 0.33) * 14.0, 2.0));
        gl_FragColor = vec4(vec3(0.42, 0.55, 0.75) * earth + vec3(0.25, 0.5, 1.0) * limb + 0.03, 1.0);
      }`,
  });
  const geometry = new THREE.SphereGeometry(5, 32, 32);
  scene.add(new THREE.Mesh(geometry, material));
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  geometry.dispose();
  material.dispose();
  return target;
}

export function Lights() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const { gl, scene } = useThree();
  const { earthStyle } = useView();
  const isReal = earthStyle === 'real';

  useEffect(() => {
    const surroundings = createSurroundings(gl);
    scene.environment = surroundings.texture;
    return () => {
      scene.environment = null;
      surroundings.dispose();
    };
  }, [gl, scene]);

  useFrame(({ camera }, delta) => {
    sun.current?.position.copy(frameState.sunDirection).multiplyScalar(60);

    nadir.copy(camera.position).normalize().negate();
    scene.environmentRotation.setFromQuaternion(toNadir.setFromUnitVectors(DOWN, nadir));
    const dayBelow = Math.max(0, -nadir.dot(frameState.sunDirection));
    scene.environmentIntensity = isOverview(getView().cameraMode)
      ? OVERVIEW_FILL
      : NIGHT_EARTHSHINE + EARTHSHINE * dayBelow;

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
      <directionalLight ref={sun} intensity={isReal ? 2.8 : 2.0} color="#fff3e0" />
      {/* Fills so the unlit side stays readable */}
      <ambientLight intensity={isReal ? 0.14 : 0.3} />
      {!isReal && <directionalLight position={[-5, -3, -5]} intensity={0.2} color="#4488cc" />}
    </>
  );
}
