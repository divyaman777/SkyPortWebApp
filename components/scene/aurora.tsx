'use client';

/**
 * Aurora curtains from NOAA's live OVATION forecast. The forecast gives the
 * probability on the ground; the curtains stand on it as a stack of additive
 * shells, green low down (oxygen at ~110 km) and red higher up (~250 km).
 */

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { fetchAuroraOval, type AuroraPoint } from '@/lib/space-weather';
import { EARTH_RADIUS, UNITS_PER_KM } from '@/lib/space-scale';
import { useView } from '@/lib/view-store';
import { frameState } from './frame-state';

const REFRESH_MS = 10 * 60 * 1000;
const LAYERS = { high: 14, low: 12 };
/** From low orbit the curtains fill the view, so they need less of a boost. */
const GAIN = { near: 5, far: 11 };
const BASE_KM = 95;
const TOP_KM = 270;
const CAP_ANGLE = (55 * Math.PI) / 180; // ovals stay poleward of ~40 deg latitude

const VERTEX = /* glsl */ `
  uniform float uThickness;
  attribute float layer; // 0 = lowest shell, 1 = highest
  varying float vLayer;
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vWorldNormal;
  void main() {
    vLayer = layer;
    vUv = uv;
    vLocal = position;
    vWorldNormal = normalize(mat3(modelMatrix) * position);
    float altitudeKm = mix(${BASE_KM.toFixed(1)}, ${TOP_KM.toFixed(1)}, layer);
    float radius = 2.0 + altitudeKm * ${UNITS_PER_KM.toPrecision(8)} * uThickness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * radius, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uProbability;
  uniform vec3 uSunDirection;
  uniform float uTime;
  uniform float uLayerCount;
  uniform float uGain;
  varying float vLayer;
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vWorldNormal;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  void main() {
    float probability = texture2D(uProbability, vUv).r;
    float night = 1.0 - smoothstep(-0.12, 0.08, dot(vWorldNormal, uSunDirection));
    float strength = probability * night;
    if (strength < 0.01) discard;

    // Folded sheets: thin ridges of a slowly drifting, warped noise field
    vec3 warp = vLocal * 9.0 + vec3(0.0, uTime * 0.02, 0.0);
    vec3 p = vLocal * 16.0 + 1.6 * vec3(noise(warp), noise(warp + 7.0), noise(warp + 13.0));
    float ridge = 1.0 - abs(2.0 * noise(p + uTime * 0.03) - 1.0);
    float rays = 0.6 + 0.4 * noise(vLocal * 130.0 + uTime * 0.15);
    float curtains = pow(ridge, 7.0) * rays * 1.5 + 0.12;

    vec3 green = vec3(0.10, 1.0, 0.42) * exp(-vLayer * 4.0);
    vec3 red = vec3(0.85, 0.12, 0.32) * 0.28 * smoothstep(0.25, 0.8, vLayer) * (1.0 - vLayer);
    float fadeIn = smoothstep(0.0, 0.08, vLayer + 0.04);
    gl_FragColor = vec4((green + red) * strength * curtains * fadeIn * uGain / uLayerCount, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const GRID_WIDTH = 360;
const GRID_HEIGHT = 181;

/** The forecast as a map in the same layout as the Earth textures. */
function probabilityTexture(points: AuroraPoint[]): THREE.DataTexture {
  const grid = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  for (const { lon, lat, prob } of points) {
    const column = (Math.round(lon) + 180) % GRID_WIDTH;
    const row = Math.round(lat) + 90;
    grid[row * GRID_WIDTH + column] = Math.min(255, (prob / 60) * 255);
  }
  const texture = new THREE.DataTexture(grid, GRID_WIDTH, GRID_HEIGHT, THREE.RedFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One polar cap, instanced once per shell. */
function capGeometry(pole: 'north' | 'south', layers: number): THREE.InstancedBufferGeometry {
  const thetaStart = pole === 'north' ? 0 : Math.PI - CAP_ANGLE;
  const cap = new THREE.SphereGeometry(1, 180, 40, 0, Math.PI * 2, thetaStart, CAP_ANGLE);
  // Texture coordinates must follow true latitude, not the cap's own 0..1
  const { position, uv } = cap.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, 0.5 + Math.asin(THREE.MathUtils.clamp(position.getY(i), -1, 1)) / Math.PI);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = cap.index;
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', uv);
  const heights = Float32Array.from({ length: layers }, (_, i) => i / (layers - 1));
  geometry.setAttribute('layer', new THREE.InstancedBufferAttribute(heights, 1));
  geometry.instanceCount = layers;
  return geometry;
}

/** Lives inside the rotating Earth group: the ovals are fixed to the ground. */
export function Aurora() {
  const { quality } = useView();
  const layers = LAYERS[quality];

  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uProbability: { value: probabilityTexture([]) },
      uSunDirection: { value: frameState.sunDirection },
      uThickness: { value: 1 },
      uTime: { value: 0 },
      uLayerCount: { value: layers },
      uGain: { value: GAIN.far },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }), [layers]);
  const caps = useMemo(() => [capGeometry('north', layers), capGeometry('south', layers)], [layers]);

  useEffect(() => {
    let cancelled = false;
    const load = () => fetchAuroraOval().then(forecast => {
      if (cancelled || !forecast) return;
      material.uniforms.uProbability.value.dispose();
      material.uniforms.uProbability.value = probabilityTexture(forecast.points);
    });
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
      material.uniforms.uProbability.value.dispose();
      material.dispose();
      caps.forEach(cap => cap.dispose());
    };
  }, [material, caps]);

  useFrame(state => {
    const distance = state.camera.position.length() - EARTH_RADIUS;
    material.uniforms.uGain.value = THREE.MathUtils.lerp(GAIN.near, GAIN.far, THREE.MathUtils.smoothstep(distance, 0.3, 3));
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uThickness.value = frameState.atmosphereThickness;
  });

  return (
    <>
      {caps.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={material} renderOrder={2} frustumCulled={false} raycast={() => null} />
      ))}
    </>
  );
}
