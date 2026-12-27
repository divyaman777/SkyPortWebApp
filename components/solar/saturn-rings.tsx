'use client';

/** Saturn's rings: brightness of both sides and thickness as Cassini measured them. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import { RING_FROM_KM, RING_SHADER, RING_TO_KM, loadRings } from '@/lib/solar/ring-data';
import { pixelRadius, solarFrame, toScene, toSceneAxes } from './solar-frame';

const VERTEX = /* glsl */ `
  uniform float uScale;
  varying vec3 vFromCentre; // km
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vFromCentre = mat3(modelMatrix) * position / uScale;
    vToEye = -world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uRings;
  uniform vec3 uSun;
  uniform vec3 uNormal;
  uniform vec2 uRadii; // Saturn's, at the equator and the pole, km
  varying vec3 vFromCentre;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  ${RING_SHADER}

  /** Saturn's own shadow, with the planet squashed into a unit ball. */
  float sunlight() {
    vec3 stretch = vec3(1.0) / uRadii.x;
    float flat_ = uRadii.x / uRadii.y - 1.0;
    vec3 p = vFromCentre * stretch;
    vec3 d = uSun;
    p += uNormal * dot(p, uNormal) * flat_;
    d += uNormal * dot(d, uNormal) * flat_;
    float b = dot(p, d);
    float a = dot(d, d);
    float c = dot(p, p) - 1.0;
    if (b > 0.0) return 1.0;
    float aside = sqrt(max(0.0, dot(p, p) - b * b / a));
    return smoothstep(0.996, 1.004, aside);
  }

  void main() {
    #include <logdepthbuf_fragment>
    float u = (length(vFromCentre) - ${RING_FROM_KM.toFixed(1)}) / ${(RING_TO_KM - RING_FROM_KM).toFixed(1)};
    float width = min(fwidth(u), 0.1);
    if (u <= 0.0 || u >= 1.0) discard;
    float sunHeight = dot(uSun, uNormal);
    float eyeHeight = dot(normalize(vToEye), uNormal);
    bool lit = sunHeight * eyeHeight > 0.0;
    float mu0 = abs(sunHeight);
    float mu = max(abs(eyeHeight), 0.03);
    vec3 color = vec3(0.0);
    float cover = 0.0;
    for (int k = 0; k < RING_TAPS; k++) {
      float place = ringPlace(u, width, k);
      float share = 1.0 - exp(-ringDepth(uRings, place) / mu);
      color += pow(texture2D(uRings, vec2(place, lit ? 1.0 / 6.0 : 0.5)).rgb, vec3(2.2)) * share;
      cover += share;
    }
    color /= max(cover, 1e-4);
    cover /= float(RING_TAPS);
    // Both pictures were taken with the Sun higher above the rings than it often is
    float reference = lit ? 0.612 : 0.29;
    float brightness = min(1.4, (mu0 / (mu0 + mu)) / reference);
    gl_FragColor = vec4(color * 2.1 * brightness * sunlight(), cover);
    if (cover < 0.004) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const [north, sun, position] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);

export function createRings(): { geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } {
  const [equator, , pole] = getBody('saturn')!.facts.radiiKm!;
  const geometry = new THREE.RingGeometry(RING_FROM_KM, RING_TO_KM, 256, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uRings: { value: null }, uScale: { value: 1 }, uSun: { value: new THREE.Vector3() }, uNormal: { value: new THREE.Vector3() },
      uRadii: { value: new THREE.Vector2(equator, pole) },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  return { geometry, material };
}

export function SaturnRings() {
  const mesh = useRef<THREE.Mesh>(null);
  const saturn = getBody('saturn')!;
  const { geometry, material } = useMemo(createRings, []);
  useEffect(() => () => { material.dispose(); geometry.dispose(); }, [material, geometry]);

  const isRequested = useRef(false);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = false;
    const centre = positionOf('saturn', solarFrame.days);
    if (!centre) return;
    toScene(centre, position);
    if (pixelRadius(RING_TO_KM, position.length()) < 2) return;
    if (!isRequested.current) {
      isRequested.current = true;
      loadRings().then(texture => { material.uniforms.uRings.value = texture; }).catch(err => console.warn('[SKYPORT] No ring data:', err));
    }
    if (!material.uniforms.uRings.value) return;
    toSceneAxes(axesOf(saturn, solarFrame.days).north, north);
    toSceneAxes(centre.map(x => -x) as Vec3, sun).normalize();
    material.uniforms.uSun.value.copy(sun);
    material.uniforms.uNormal.value.copy(north);
    material.uniforms.uScale.value = solarFrame.unitsPerKm;
    mesh.current.position.copy(position);
    mesh.current.quaternion.setFromUnitVectors(UP, north);
    mesh.current.scale.setScalar(solarFrame.unitsPerKm);
    mesh.current.visible = true;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} renderOrder={2} />;
}
