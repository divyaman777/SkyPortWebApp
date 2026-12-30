'use client';

/** The stars of a photo in space, each at its own distance from Earth, dimmed by the dust between it and the camera. */

import { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { roomIn } from '@/lib/phone/room';
import { telescope } from '../telescope';
import { flight } from './flight';
import { CLOUD_LOOKUP } from './gas-material';

const [BYTES_PER_STAR, PLACE_SCALE] = [12, 16000]; // as written by scripts/build-deep-sky-3d.mjs
const FLUX_STEPS = 24;
const PHOTO_PX = 1400;
const AFTER_GAS = -6;

const VERTEX = /* glsl */ `
  precision highp sampler3D;
  ${CLOUD_LOOKUP}
  attribute vec3 tint;
  attribute float flux;       // in the photo
  uniform float uDistance;    // from the camera to the middle of the object
  uniform float uEarth;       // from Earth to there
  uniform float uPhotoPx;     // size of one photo pixel on the screen
  uniform float uPixelRatio;
  uniform float uHasCloud;
  uniform float uOpacity;
  varying vec3 vColour;

  void main() {
    vec3 place = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
    // As bright as in the photo when seen from Earth; from nearer by the inverse square, within what a screen can show
    float own = (uEarth - place.z) / uEarth;
    float nearer = uDistance / max(0.02, distance(uEye, place));
    float seen = flux * clamp(own * own * nearer * nearer, 0.3, 6.0);
    float arrived = smoothstep(uEarth * 0.6, uEarth * 0.2, uDistance);
    if (uHasCloud > 0.5) seen *= mix(1.0, clearView(place), arrived);
    // Stars that only happen to be in the same direction from Earth would huddle in one spot of the sky here
    seen *= 1.0 - arrived * smoothstep(2.5, 7.0, abs(place.z));
    float radius = sqrt(seen) * 0.62 * uPhotoPx;
    float size = clamp(radius, 0.55, 26.0);
    vColour = tint * min(1.0, (radius * radius) / (size * size) * 1.4) * uOpacity;
    gl_PointSize = size * 5.0 * uPixelRatio;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 5.0;
    float core = exp(-r * r * 1.9);
    float glow = 0.05 * max(0.0, 1.0 - r / 2.5);
    // The middle of a bright star is white in any photo
    vec3 colour = mix(vColour, vec3(max(vColour.r, max(vColour.g, vColour.b))), core * 0.55);
    gl_FragColor = vec4(colour * core + vColour * glow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function starGeometry(file: ArrayBuffer): THREE.BufferGeometry {
  const view = new DataView(file);
  const count = Math.floor(file.byteLength / BYTES_PER_STAR);
  const [places, tints, fluxes] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
  const colour = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const at = k * BYTES_PER_STAR;
    const z = view.getFloat32(at + 4, true);
    const scale = 1 - z / flight.earthDistance; // the farther a star, the farther it is from the photo's middle
    places.set([(view.getInt16(at, true) / PLACE_SCALE) * scale, (view.getInt16(at + 2, true) / PLACE_SCALE) * scale, z], k * 3);
    colour.setRGB(view.getUint8(at + 8) / 255, view.getUint8(at + 9) / 255, view.getUint8(at + 10) / 255, THREE.SRGBColorSpace);
    tints.set([colour.r, colour.g, colour.b], k * 3);
    fluxes[k] = 10 ** (view.getUint8(at + 11) / FLUX_STEPS - 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('flux', new THREE.BufferAttribute(fluxes, 1));
  return geometry;
}

/** Null until they have loaded. */
export function usePhotoStars(id: string): THREE.BufferGeometry | null {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  useEffect(() => {
    let isCancelled = false;
    let loaded: THREE.BufferGeometry | null = null;
    fetch(`/data/deep-sky/${id}.stars`)
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer(); })
      .then(file => { if (!isCancelled) setGeometry(loaded = starGeometry(file)); })
      .catch(err => console.warn(`[SKYPORT] Stars of ${id} unavailable:`, err));
    return () => { isCancelled = true; loaded?.dispose(); };
  }, [id]);
  return geometry;
}

export function PhotoStars({ geometry, cloud, eye }: { geometry: THREE.BufferGeometry; cloud: { volume: { volume: { texture: THREE.Texture } }; half: THREE.Vector3 } | null; eye: THREE.Vector3 }) {
  const { size, viewport } = useThree();
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      uVolume: { value: cloud?.volume.volume.texture ?? null }, uHalf: { value: cloud?.half ?? new THREE.Vector3(1, 1, 1) }, uHasCloud: { value: cloud ? 1 : 0 },
      uEye: { value: eye }, uDistance: { value: 1 }, uEarth: { value: 1 }, uPhotoPx: { value: 1 }, uPixelRatio: { value: 1 }, uOpacity: { value: 1 },
    },
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
  }), [cloud, eye]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const { uniforms } = material;
    const tangent = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2));
    uniforms.uDistance.value = flight.distance;
    uniforms.uEarth.value = flight.earthDistance;
    uniforms.uPhotoPx.value = roomIn(size).height / (tangent * flight.distance) / PHOTO_PX;
    uniforms.uPixelRatio.value = viewport.dpr;
    uniforms.uOpacity.value = telescope.away;
  });
  return <points geometry={geometry} material={material} renderOrder={AFTER_GAS} frustumCulled={false} raycast={() => null} />;
}
