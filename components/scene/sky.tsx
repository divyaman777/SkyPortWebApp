'use client';

/**
 * Everything infinitely far away: 9,096 catalogue stars, the Milky Way, the
 * planets and the Sun, all in their true directions for the current date.
 *
 * The backdrop follows the camera and is drawn first without depth, so Earth
 * and the Moon cover it no matter how far the camera's far plane reaches.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { precessionMatrix, sunlitFraction, type Vec3 } from '@/lib/frames';
import { UNITS_PER_KM } from '@/lib/space-scale';
import { getFrameDate } from '@/lib/sim-clock';
import { useView } from '@/lib/view-store';
import { frameState } from './frame-state';
import { SceneLabel } from './scene-label';

const SKY_DISTANCE = 900;
const BACKDROP = { depthTest: false, depthWrite: false, transparent: false } as const;
const DRAW_FIRST = -10;

// ─── Point sources: stars and planets ────────────────────────

const POINT_VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float magnitude;
  uniform float uPixelRatio;
  uniform float uBrightness;
  varying vec3 vColor;
  void main() {
    // The eye's response is compressed: 100x the light looks ~10x as bright
    float light = pow(10.0, -0.22 * (magnitude - 2.6));
    vColor = tint * min(light, 2.6) * uBrightness;
    gl_PointSize = (1.5 + clamp(light - 0.7, 0.0, 3.6) * 0.8) * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * exp(-3.5 * r * r) * step(r, 1.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Star colour from its B-V index (Ballesteros temperature, then black body). */
function starColor(bv: number, out: THREE.Color): THREE.Color {
  const kelvin = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  const t = kelvin / 100;
  const red = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const channel = (value: number) => THREE.MathUtils.clamp(value / 255, 0, 1);
  return out.setRGB(channel(red), channel(green), channel(blue), THREE.SRGBColorSpace);
}

function pointGeometry(positions: Float32Array, tints: Float32Array, magnitudes: Float32Array) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('magnitude', new THREE.BufferAttribute(magnitudes, 1));
  return geometry;
}

const STAR_STRIDE = 5; // x, y, z, magnitude, B-V (scripts/build-sky.mjs)

function starGeometry(data: Float32Array): THREE.BufferGeometry {
  const count = data.length / STAR_STRIDE;
  const positions = new Float32Array(count * 3);
  const tints = new Float32Array(count * 3);
  const magnitudes = new Float32Array(count);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [x, y, z, magnitude, bv] = data.subarray(i * STAR_STRIDE, (i + 1) * STAR_STRIDE);
    positions.set([x * SKY_DISTANCE, y * SKY_DISTANCE, z * SKY_DISTANCE], i * 3);
    starColor(bv, color).toArray(tints, i * 3);
    magnitudes[i] = magnitude;
  }
  return pointGeometry(positions, tints, magnitudes);
}

export const STAR_BRIGHTNESS = 0.85;
export const MILKY_WAY_BRIGHTNESS = 0.3;

/** The star catalogue, null until it has loaded, and the material for point sources. */
export function useStars(pixelRatio: number) {
  const [stars, setStars] = useState<THREE.BufferGeometry | null>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: { uPixelRatio: { value: 1 }, uBrightness: { value: STAR_BRIGHTNESS } },
    blending: THREE.AdditiveBlending,
    ...BACKDROP,
  }), []);
  useEffect(() => { material.uniforms.uPixelRatio.value = pixelRatio; }, [material, pixelRatio]);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/stars.bin')
      .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(buffer => { if (!cancelled) setStars(starGeometry(new Float32Array(buffer))); })
      .catch(err => console.warn('[SKYPORT] Star catalogue unavailable:', err));
    return () => { cancelled = true; };
  }, []);
  return { stars, material };
}

// ─── Planets ─────────────────────────────────────────────────

const PLANETS = [
  { body: Astronomy.Body.Mercury, name: 'Mercury', color: '#d8cfc4' },
  { body: Astronomy.Body.Venus, name: 'Venus', color: '#fff6e0' },
  { body: Astronomy.Body.Mars, name: 'Mars', color: '#ff9a62' },
  { body: Astronomy.Body.Jupiter, name: 'Jupiter', color: '#ffeecf' },
  { body: Astronomy.Body.Saturn, name: 'Saturn', color: '#ffe3a6' },
];
const PLANET_REFRESH_MS = 20 * 60 * 1000; // Mercury moves < 0.03 deg meanwhile

function planetPosition(body: Astronomy.Body, date: Date): [number, number, number] {
  const v = Astronomy.GeoVector(body, date, true);
  const k = SKY_DISTANCE / v.Length();
  return [v.x * k, v.y * k, v.z * k];
}

function Planets({ material }: { material: THREE.ShaderMaterial }) {
  const { cameraMode } = useView();
  const [computedFor, setComputedFor] = useState(() => getFrameDate());

  useFrame(() => {
    const date = getFrameDate();
    if (Math.abs(date.getTime() - computedFor.getTime()) > PLANET_REFRESH_MS) setComputedFor(date);
  });

  const positions = useMemo(() => PLANETS.map(p => planetPosition(p.body, computedFor)), [computedFor]);
  const geometry = useMemo(() => pointGeometry(
    new Float32Array(positions.flat()),
    new Float32Array(PLANETS.flatMap(p => new THREE.Color(p.color).toArray())),
    Float32Array.from(PLANETS, p => Astronomy.Illumination(p.body, computedFor).mag),
  ), [positions, computedFor]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <>
      <points geometry={geometry} material={material} renderOrder={DRAW_FIRST} frustumCulled={false} raycast={() => null} />
      {cameraMode === 'sky' && PLANETS.map((planet, i) => (
        <SceneLabel key={planet.name} position={positions[i]}>
          <div className="mt-6 font-mono text-[10px] text-[#ffe9b8] opacity-80 whitespace-nowrap">{planet.name}</div>
        </SceneLabel>
      ))}
    </>
  );
}

// ─── Milky Way ───────────────────────────────────────────────

const MILKY_WAY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * ${SKY_DISTANCE.toFixed(1)}, 1.0);
  }
`;

const MILKY_WAY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uBrightness;
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    // Right ascension grows to the left in the source image
    vec2 uv = vec2(0.5 - atan(d.y, d.x) / 6.2831853, 0.5 + asin(clamp(d.z, -1.0, 1.0)) / 3.14159265);
    vec3 light = texture2D(uMap, uv).rgb;
    gl_FragColor = vec4(light * light * uBrightness, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function MilkyWay({ brightness }: { brightness: { value: number } }) {
  const material = useMemo(() => {
    const map = new THREE.TextureLoader().load('/textures/milkyway-2k.jpg');
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearFilter; // mipmaps would draw a seam at RA 12h
    map.generateMipmaps = false;
    return new THREE.ShaderMaterial({
      vertexShader: MILKY_WAY_VERTEX,
      fragmentShader: MILKY_WAY_FRAGMENT,
      uniforms: { uMap: { value: map }, uBrightness: brightness },
      side: THREE.DoubleSide,
      ...BACKDROP,
    });
  }, [brightness]);
  useEffect(() => () => {
    material.uniforms.uMap.value.dispose();
    material.dispose();
  }, [material]);
  return (
    <mesh material={material} renderOrder={DRAW_FIRST - 1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[1, 48, 24]} />
    </mesh>
  );
}

// ─── Sun ─────────────────────────────────────────────────────

const SUN_SPRITE_DEG = 40; // width of the glare quad

const SUN_VERTEX = /* glsl */ `
  varying vec2 vAngle; // degrees from the Sun's centre
  void main() {
    vAngle = position.xy * ${SUN_SPRITE_DEG.toFixed(1)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUN_DISC_FRAGMENT = /* glsl */ `
  varying vec2 vAngle;
  void main() {
    float angle = length(vAngle);
    float edge = min(1.0, angle / 0.266);
    float limbDarkening = 0.4 + 0.6 * sqrt(1.0 - edge * edge);
    float disc = (1.0 - smoothstep(0.25, 0.28, angle)) * limbDarkening;
    gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * disc * 60.0, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SUN_GLARE_FRAGMENT = /* glsl */ `
  uniform float uVisible;
  varying vec2 vAngle;
  void main() {
    float angle = length(vAngle);
    float fade = 1.0 - smoothstep(4.0, ${(SUN_SPRITE_DEG / 2).toFixed(1)}, angle);
    float halo = 0.55 / (0.35 + angle * angle * 1.4) + 0.05 * exp(-angle * 0.28);
    float direction = atan(vAngle.y, vAngle.x);
    float rays = pow(abs(cos(direction * 3.0)), 60.0) * 0.16 * exp(-angle * 0.5);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * (halo + rays) * fade * uVisible, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function Sun() {
  const group = useRef<THREE.Group>(null);
  const disc = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SUN_VERTEX,
    fragmentShader: SUN_DISC_FRAGMENT,
    blending: THREE.AdditiveBlending,
    ...BACKDROP,
  }), []);
  const glare = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SUN_VERTEX,
    fragmentShader: SUN_GLARE_FRAGMENT,
    uniforms: { uVisible: { value: 1 } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }), []);
  useEffect(() => () => {
    disc.dispose();
    glare.dispose();
  }, [disc, glare]);

  useFrame(({ camera }) => {
    if (!group.current) return;
    group.current.position.copy(camera.position).addScaledVector(frameState.sunDirection, SKY_DISTANCE);
    group.current.quaternion.copy(camera.quaternion);

    // How much of the Sun the Earth leaves uncovered, seen from the camera
    const eyeKm = camera.position.clone().divideScalar(UNITS_PER_KM);
    const sun = frameState.sunDirection.clone().multiplyScalar(1.496e8);
    glare.uniforms.uVisible.value = frameState.sunVisible = sunlitFraction(eyeKm.toArray() as Vec3, sun.toArray() as Vec3);
  });

  const size = 2 * SKY_DISTANCE * Math.tan(THREE.MathUtils.degToRad(SUN_SPRITE_DEG / 2));
  return (
    <group ref={group}>
      <group scale={size}>
        <mesh material={disc} renderOrder={DRAW_FIRST + 1} frustumCulled={false} raycast={() => null}>
          <planeGeometry />
        </mesh>
        <mesh material={glare} renderOrder={50} frustumCulled={false} raycast={() => null}>
          <planeGeometry />
        </mesh>
      </group>
    </group>
  );
}

// ─── Composition ─────────────────────────────────────────────

const rotation = new THREE.Matrix4();

/** J2000 axes → scene axes for the given date. */
function orientSky(date: Date, out: THREE.Quaternion): void {
  const [x, y, z] = precessionMatrix(date);
  rotation.set(
    x[0], x[1], x[2], 0,
    z[0], z[1], z[2], 0,
    -y[0], -y[1], -y[2], 0,
    0, 0, 0, 1,
  );
  out.setFromRotationMatrix(rotation);
}

const gaze = new THREE.Vector3();
const SUN_DAZZLE = 0.85; // share of starlight lost with the Sun in view

export function Sky() {
  const celestial = useRef<THREE.Group>(null);
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material } = useStars(pixelRatio);
  const milkyWayBrightness = useMemo(() => ({ value: MILKY_WAY_BRIGHTNESS }), []);

  useFrame(({ camera }) => {
    if (!celestial.current) return;
    celestial.current.position.copy(camera.position);
    orientSky(getFrameDate(), celestial.current.quaternion);

    // Standing on the ground, daylight washes the stars out
    const altitude = camera.position.length() - 2;
    const sunHeight = camera.position.dot(frameState.sunDirection) / camera.position.length();
    const inAir = 1 - THREE.MathUtils.smoothstep(altitude, 0.005, 0.06);
    const darkness = frameState.skyDarkness = 1 - inAir * THREE.MathUtils.smoothstep(sunHeight, -0.25, -0.02);

    // As for the eye or a camera, the Sun in view drowns out the stars
    const offAxis = camera.getWorldDirection(gaze).angleTo(frameState.sunDirection);
    const lens = camera as THREE.PerspectiveCamera;
    const halfWidth = THREE.MathUtils.degToRad(lens.fov / 2) * Math.max(1, lens.aspect);
    const dazzle = SUN_DAZZLE * frameState.sunVisible * (1 - THREE.MathUtils.smoothstep(offAxis, halfWidth, halfWidth + 0.25));
    material.uniforms.uBrightness.value = STAR_BRIGHTNESS * darkness * (1 - dazzle);
    milkyWayBrightness.value = MILKY_WAY_BRIGHTNESS * darkness * (1 - dazzle);
  });

  return (
    <>
      <group ref={celestial}>
        <MilkyWay brightness={milkyWayBrightness} />
        {stars && (
          <points geometry={stars} material={material} renderOrder={DRAW_FIRST} frustumCulled={false} raycast={() => null} />
        )}
        <Planets material={material} />
      </group>
      <Sun />
    </>
  );
}
