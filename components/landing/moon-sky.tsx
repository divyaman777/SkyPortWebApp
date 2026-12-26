'use client';

/**
 * The sky over the Moon at the moment the ground was photographed: black by day,
 * with the Sun and Earth where they stood. No stars: next to sunlit ground
 * neither an eye nor a camera can see them.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { LandingDetails, SkyPlace } from '@/lib/landing/landing-data';
import { siteFrame } from '../sites/site-frame';
import { SunLamp, sunDirection } from '../sites/sun-lamp';
import { useSurroundings } from './surroundings';

const BACKDROP_M = 1000;
const SUNLIGHT = new THREE.Color('#fffaf2');
const SUN_INTENSITY = 3.6;
const GROUND_GLOW = new THREE.Color('#8b8883').multiplyScalar(0.62); // sunlit dust, as metal mirrors it
const NEAREST_SHADOW_M = 9;
/** Width of the glare around the Sun, in widths of the Sun. */
const GLARE = 26;

const FACING_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy * 2.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
/** Without air there is no halo: what remains is the glare inside a lens. */
const SUN_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  void main() {
    float r = length(vAt) * ${GLARE.toFixed(1)}; // in radii of the Sun
    float disc = 1.0 - smoothstep(0.92, 1.05, r);
    float glare = 0.55 / (1.0 + r * r * 0.55) * (1.0 - smoothstep(0.55, 1.0, length(vAt)));
    gl_FragColor = vec4(vec3(1.0, 0.985, 0.95) * (disc * 6.0 + glare), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const EARTH_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const EARTH_FRAGMENT = /* glsl */ `
  #include <common>
  uniform sampler2D uDay, uMasks;
  uniform vec3 uSun, uNorth, uPrime, uTowards;
  varying vec3 vNormal;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 east = cross(uNorth, uPrime);
    vec2 uv = vec2(atan(dot(n, east), dot(n, uPrime)) / PI2 + 0.5, asin(clamp(dot(n, uNorth), -1.0, 1.0)) / PI + 0.5);
    // By explicit level: the jump from 180° east to west would leave a seam
    vec3 ground = textureLod(uDay, uv, 2.0).rgb;
    float clouds = textureLod(uMasks, uv, 2.0).b;
    float light = max(dot(n, uSun), 0.0);
    float rim = 1.0 - max(dot(n, -uTowards), 0.0);
    vec3 color = mix(ground * 1.3, vec3(0.9), clouds * 0.92) * light;
    color += vec3(0.2, 0.42, 0.95) * pow(rim, 2.4) * light * 1.2;
    gl_FragColor = vec4(color * 1.5, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const radiusAt = (distance: number, { width }: SkyPlace) => Math.sin(THREE.MathUtils.degToRad(width / 2)) * distance;

function newSunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: FACING_VERTEX, fragmentShader: SUN_FRAGMENT, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: false });
}

function Earth({ earth, sun }: { earth: NonNullable<LandingDetails['earth']>; sun: THREE.Vector3 }) {
  const towards = useMemo(() => sunDirection(earth), [earth]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: EARTH_VERTEX, fragmentShader: EARTH_FRAGMENT, depthTest: false, depthWrite: false,
    uniforms: {
      uDay: { value: null }, uMasks: { value: null }, uSun: { value: sun }, uTowards: { value: towards },
      uNorth: { value: new THREE.Vector3(...earth.north) }, uPrime: { value: new THREE.Vector3(...earth.prime) },
    },
  }), [earth, sun, towards]);
  useEffect(() => {
    let isGone = false;
    const textures: THREE.Texture[] = [];
    const show = async (uniform: string, url: string, colorSpace: THREE.ColorSpace) => {
      const texture = await new THREE.TextureLoader().loadAsync(url);
      if (isGone) return texture.dispose();
      texture.colorSpace = colorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      textures.push(texture);
      material.uniforms[uniform].value = texture;
    };
    Promise.all([show('uDay', '/textures/earth-day-2k.jpg', THREE.SRGBColorSpace), show('uMasks', '/textures/earth-masks-2k.jpg', THREE.NoColorSpace)])
      .catch(error => console.warn('[SKYPORT] Picture of Earth unavailable:', error));
    return () => {
      isGone = true;
      textures.forEach(texture => texture.dispose());
      material.dispose();
    };
  }, [material]);
  return (
    <mesh position={towards.clone().multiplyScalar(BACKDROP_M)} material={material} renderOrder={-8} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[radiusAt(BACKDROP_M, earth), 64, 48]} />
    </mesh>
  );
}

export function MoonSky({ sun, earth }: Pick<LandingDetails, 'sun' | 'earth'>) {
  const backdrop = useRef<THREE.Group>(null);
  const disc = useRef<THREE.Mesh>(null);
  const direction = useMemo(() => sunDirection(sun), [sun]);
  const sunMaterial = useMemo(newSunMaterial, []);
  useEffect(() => () => sunMaterial.dispose(), [sunMaterial]);
  useSurroundings(GROUND_GLOW);
  useEffect(() => { siteFrame.areShadowsStale = true; }, [direction]);
  useFrame(({ camera }) => {
    backdrop.current?.position.copy(camera.position);
    disc.current?.quaternion.copy(camera.quaternion);
  }, -40);

  return (
    <>
      <group ref={backdrop}>
        <mesh ref={disc} position={direction.clone().multiplyScalar(BACKDROP_M)} scale={radiusAt(BACKDROP_M, sun) * 2 * GLARE} material={sunMaterial} renderOrder={-9} frustumCulled={false} raycast={() => null}>
          <planeGeometry />
        </mesh>
        {earth && <Earth earth={earth} sun={direction} />}
      </group>
      <SunLamp color={SUNLIGHT} intensity={SUN_INTENSITY} direction={direction} nearestShadow={NEAREST_SHADOW_M} />
    </>
  );
}
