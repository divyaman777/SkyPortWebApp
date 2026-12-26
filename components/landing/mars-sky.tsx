'use client';

/** The daytime sky over Mars at the moment the ground was photographed, with the Sun where it stood. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkyPlace } from '@/lib/landing/landing-data';
import { siteFrame } from '../sites/site-frame';
import { SunLamp, sunDirection } from '../sites/sun-lamp';
import { SKY_COLOR } from './air';
import { useSurroundings } from './surroundings';

const DOME_M = 1000;
const SUNLIGHT = new THREE.Color('#fff0dc');
const SUN_INTENSITY = 2.5; // the rest of it reaches the ground from the whole sky
const NEAREST_SHADOW_M = 9;
const GROUND_GLOW = new THREE.Color(0.32, 0.18, 0.09);
const SKY_GLOW = new THREE.Color(0.5, 0.34, 0.2);

const VERTEX = /* glsl */ `
  varying vec3 vTowards;
  void main() {
    vTowards = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform float uSunCosine; // of half the Sun's width
  varying vec3 vTowards;
  ${SKY_COLOR}
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec3 towards = normalize(vTowards);
    vec3 color = skyColor(towards, uSun);
    float edge = (1.0 - uSunCosine) * 0.25;
    color += vec3(4.0, 3.6, 3.1) * smoothstep(uSunCosine - edge, uSunCosine + edge, dot(towards, uSun));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (hash21(gl_FragCoord.xy) - 0.5) / 255.0; // hides the steps in so soft a gradient
  }`;

export function MarsSky({ sun }: { sun: SkyPlace }) {
  const dome = useRef<THREE.Mesh>(null);
  const direction = useMemo(() => sunDirection(sun), [sun]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthTest: false, depthWrite: false,
    toneMapped: false, // like the ground, so that measured colours stay as they are
    uniforms: { uSun: { value: direction }, uSunCosine: { value: Math.cos(THREE.MathUtils.degToRad(sun.width / 2)) } },
  }), [direction, sun.width]);
  useEffect(() => () => material.dispose(), [material]);
  useSurroundings(GROUND_GLOW, SKY_GLOW);
  useEffect(() => { siteFrame.areShadowsStale = true; }, [direction]);
  useFrame(({ camera }) => { dome.current?.position.copy(camera.position); }, -40);
  return (
    <>
      <mesh ref={dome} material={material} renderOrder={-10} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[DOME_M, 48, 32]} />
      </mesh>
      <SunLamp color={SUNLIGHT} intensity={SUN_INTENSITY} direction={direction} nearestShadow={NEAREST_SHADOW_M} />
    </>
  );
}
