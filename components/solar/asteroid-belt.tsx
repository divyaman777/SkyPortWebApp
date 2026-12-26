'use client';

/** Every catalogued large asteroid, moving on its own real orbit (scripts/build-asteroids.mjs). */

import { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AU_KM } from '@/lib/solar/ephemeris';
import { useSolarView } from '@/lib/solar/solar-store';
import { solarFrame, toSceneAxes } from './solar-frame';

const VERTEX = /* glsl */ `
  attribute vec4 orbit;    // a (au), e, mean anomaly at J2000, brightness
  attribute vec3 angles;   // tilt, node, closest point
  attribute vec3 tint;
  uniform float uDays;
  uniform vec3 uEye;       // au, scene axes
  uniform float uUnitsPerAu;
  uniform float uPixelRatio;
  varying vec3 vColor;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    float a = orbit.x;
    float e = orbit.y;
    float mean = mod(orbit.z + 0.01720209895 * uDays / (a * sqrt(a)), 6.28318531);
    float anomaly = mean + e * sin(mean);
    for (int k = 0; k < 6; k++) anomaly -= (anomaly - e * sin(anomaly) - mean) / (1.0 - e * cos(anomaly));
    float along = a * (cos(anomaly) - e);
    float across = a * sqrt(1.0 - e * e) * sin(anomaly);
    float cw = cos(angles.z), sw = sin(angles.z), cn = cos(angles.y), sn = sin(angles.y), ci = cos(angles.x), si = sin(angles.x);
    float u = along * cw - across * sw;
    float w = along * sw + across * cw;
    vec3 ecliptic = vec3(u * cn - w * sn * ci, u * sn + w * cn * ci, w * si);
    vec3 scene = (vec3(ecliptic.x, ecliptic.z, -ecliptic.y) - uEye) * uUnitsPerAu;
    vColor = tint * orbit.w;
    gl_PointSize = (1.0 + orbit.w * 1.3) * uPixelRatio;
    gl_Position = projectionMatrix * viewMatrix * vec4(scene, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    gl_FragColor = vec4(vColor, uOpacity * (1.0 - r * r * 0.7));
    #include <colorspace_fragment>
  }
`;

/** Near-Earth, main belt, Trojans, Centaurs, beyond Neptune: as in GROUPS of the build script. */
const TINTS = ['#ffb38a', '#c9b799', '#a6c99a', '#c5a3d6', '#93b5d8'].map(color => new THREE.Color(color));
const TURN = Math.PI * 2;

function readAsteroids(buffer: ArrayBuffer): THREE.BufferGeometry {
  const count = new DataView(buffer).getUint32(0, true);
  let offset = 4;
  const take = <T,>(create: (at: number) => T, bytesEach: number): T => {
    const array = create(offset);
    offset += count * bytesEach;
    return array;
  };
  const a = take(at => new Float32Array(buffer, at, count), 4);
  const mean = take(at => new Float32Array(buffer, at, count), 4);
  const [e, i, node, peri] = [0, 1, 2, 3].map(() => take(at => new Uint16Array(buffer, at, count), 2));
  const magnitude = take(at => new Uint8Array(buffer, at, count), 1);
  const group = take(at => new Uint8Array(buffer, at, count), 1);

  const orbit = new Float32Array(count * 4);
  const angles = new Float32Array(count * 3);
  const tint = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const size = THREE.MathUtils.clamp((14 - (magnitude[k] / 10 - 2)) / 9, 0.25, 1);
    orbit.set([a[k], e[k] / 65535, mean[k], size], k * 4);
    angles.set([(i[k] / 65536) * TURN, (node[k] / 65536) * TURN, (peri[k] / 65536) * TURN], k * 3);
    TINTS[group[k]].toArray(tint, k * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('orbit', new THREE.BufferAttribute(orbit, 4));
  geometry.setAttribute('angles', new THREE.BufferAttribute(angles, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  return geometry;
}

const eye = new THREE.Vector3();

export function AsteroidBelt() {
  const { showAsteroids } = useSolarView();
  const pixelRatio = useThree(state => state.viewport.dpr);
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uDays: { value: 0 }, uEye: { value: new THREE.Vector3() }, uUnitsPerAu: { value: 1 }, uPixelRatio: { value: 1 }, uOpacity: { value: 0 } },
    transparent: true,
    depthWrite: false,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  useEffect(() => {
    if (!showAsteroids || geometry) return;
    let cancelled = false;
    fetch('/data/solar/asteroids.bin')
      .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(buffer => { if (!cancelled) setGeometry(readAsteroids(buffer)); })
      .catch(err => console.warn('[SKYPORT] Asteroids unavailable:', err));
    return () => { cancelled = true; };
  }, [showAsteroids, geometry]);

  useFrame(() => {
    const { uniforms } = material;
    const { days, eye: eyeKm, unitsPerKm } = solarFrame;
    uniforms.uDays.value = days;
    toSceneAxes(eyeKm, eye);
    uniforms.uEye.value.copy(eye.divideScalar(AU_KM));
    uniforms.uUnitsPerAu.value = AU_KM * unitsPerKm;
    uniforms.uPixelRatio.value = pixelRatio;
    // Close to a world, asteroids are as invisible as they are in reality
    uniforms.uOpacity.value = 0.85 * (1 - THREE.MathUtils.smoothstep(unitsPerKm * AU_KM, 3, 40));
  });

  if (!showAsteroids || !geometry) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} raycast={() => null} />;
}
