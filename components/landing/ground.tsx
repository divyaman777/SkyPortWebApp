'use client';

/**
 * Real ground on another world: photos from orbit over measured heights. The
 * photos are lit by the very Sun of the scene, so they are shown as they are;
 * only the shadows of the craft are added.
 */

import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { LandingDetails, LoadedLanding, SkyPlace, Square } from '@/lib/landing/landing-data';
import { sunDirection } from '../sites/sun-lamp';
import { GROUND_HUE, HAZE_M, SKY_COLOR } from './air';

const PHOTO_FOLDER = '/textures/landing/';
const NEUTRAL_GREY = 0.45;

interface Look {
  /** Of the brightest soil on screen. */
  brightness: number;
  /** Light that still reaches a shadow, thrown back by the ground around and by the sky. */
  shade: number;
  /** Depth of the small pits between the bumps; below 0 they stand up as stones. */
  pits: number;
  /** Colour of the soil under the black-and-white photos. */
  hue: THREE.Color;
  /** Does the air blur what is far away? */
  isHazy: boolean;
}
const LOOKS: Record<LandingDetails['world'], Look> = {
  moon: { brightness: 0.46, shade: 0.12, pits: 0.8, hue: new THREE.Color(1, 1, 1), isHazy: false },
  mars: { brightness: 0.62, shade: 0.42, pits: -0.8, hue: GROUND_HUE, isHazy: true },
};

const VERTEX = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>
  varying vec2 vGround;
  varying float vHeight;
  void main() {
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    vGround = position.xz;
    vHeight = position.y;
  }`;

/**
 * Near its edge a sharper photo melts into the wider one, so that no border
 * shows. Where a photo runs out of detail, small bumps and pits are added and
 * lit by the same Sun: they show what such soil looks like, not what is there.
 */
const FRAGMENT = /* glsl */ `
  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  uniform sampler2D uPhoto, uWider;
  uniform vec3 uSquare, uWiderSquare; // centre in x and z, width
  uniform float uHasPhoto, uHasWider;
  uniform vec3 uNeutral, uSun, uHue;
  uniform float uBrightness, uShade, uPits, uHaze; // uHaze: per metre
  varying vec2 vGround;
  varying float vHeight;
  ${SKY_COLOR}

  vec2 within(vec3 square) { return (vGround - square.xy) / square.z * vec2(1.0, -1.0) + 0.5; }
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

  // Slope of smooth random hills one unit wide
  vec2 hills(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
    float a = hash21(i), b = hash21(i + vec2(1, 0)), c = hash21(i + vec2(0, 1)), d = hash21(i + vec2(1, 1));
    return du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx);
  }
  // Slope of round pits with a low rim, at most one in each unit square
  vec2 pits(vec2 p) {
    vec2 i = floor(p), f = fract(p) - 0.5;
    float size = hash21(i + 7.7);
    if (size < 0.45) return vec2(0.0);
    float radius = mix(0.08, 0.3, pow(hash21(i + 3.1), 3.0));
    vec2 away = f - (vec2(hash21(i + 1.3), hash21(i + 5.9)) - 0.5) * (1.0 - 3.2 * radius);
    float r = length(away) / radius;
    float slope = r < 1.0 ? r * 0.55 : -0.55 * exp(-(r - 1.0) * 5.0) * smoothstep(1.6, 1.2, r);
    return away / max(length(away), 1e-4) * slope * smoothstep(1.7, 1.5, r);
  }
  // 1 where a detail this wide is larger than a few pixels
  float isVisible(vec2 p) { return 1.0 - smoothstep(0.18, 0.7, max(fwidth(p.x), fwidth(p.y))); }

  vec2 bumps() {
    const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 p = vGround, slope = vec2(0.0);
    for (int k = 0; k < 6; k++) {
      p = turn * p;
      vec2 q = p * pow(2.6, float(k)) * 0.62;
      float share = isVisible(q);
      if (share <= 0.0) break;
      vec2 own = hills(q) * 0.13;
      // Pits come in every size, stones only in small ones
      if (k < 5 && (uPits > 0.0 || k > 2)) own += pits(q + 17.0) * uPits;
      // Back to the axes of the ground
      for (int back = 0; back <= k; back++) own = own * turn;
      slope += own * share;
    }
    return slope;
  }

  void main() {
    vec3 wider = mix(uNeutral, texture2D(uWider, within(uWiderSquare)).rgb, uHasWider);
    vec2 fromCentre = abs(vGround - uSquare.xy) * 2.0 / uSquare.z;
    float inner = 1.0 - smoothstep(0.8, 0.99, max(fromCentre.x, fromCentre.y));
    vec3 photo = mix(wider, texture2D(uPhoto, within(uSquare)).rgb, uHasPhoto * max(inner, 1.0 - uHasWider));
    // The camera counted light evenly, so its numbers are light, not screen colours
    vec3 color = uBrightness * photo.r * uHue;
    vec2 slope = bumps();
    float lit = max(0.0, 1.0 - dot(slope, uSun.xz) / max(uSun.y, 0.2)) / sqrt(1.0 + dot(slope, slope));
    color *= mix(1.0, min(lit, 1.9), 0.85);
    color *= mix(uShade, 1.0, getShadowMask());
    if (uHaze > 0.0) {
      vec3 away = vec3(vGround.x, vHeight, vGround.y) - cameraPosition;
      float range = length(away);
      color = mix(skyColor(vec3(away.x, 0.0, away.z) / range, uSun), color, exp(-range * uHaze));
    }
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const inScene = ({ at, size }: Square) => new THREE.Vector3(at[0], -at[1], size);

function newMaterial(square: Square, wider: Square | undefined, sun: SkyPlace, { brightness, shade, pits, hue, isHazy }: Look): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, toneMapped: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
      uPhoto: { value: null }, uWider: { value: null }, uHasPhoto: { value: 0 }, uHasWider: { value: 0 },
      uSquare: { value: inScene(square) }, uWiderSquare: { value: inScene(wider ?? square) },
      uNeutral: { value: new THREE.Vector3().setScalar(NEUTRAL_GREY) }, uSun: { value: sunDirection(sun) },
      uBrightness: { value: brightness }, uShade: { value: shade }, uPits: { value: pits }, uHue: { value: hue }, uHaze: { value: isHazy ? 1 / HAZE_M : 0 },
    }]),
  });
}

/** `inner` leaves out the cells under a sharper square. */
function squareGeometry(heights: Float32Array, { size, cells, at }: Square, inner: Square | undefined): THREE.BufferGeometry {
  const side = cells + 1;
  const step = size / cells;
  const positions = new Float32Array(side * side * 3);
  const indices: number[] = [];
  const isCovered = (east: number, north: number) =>
    !!inner && Math.abs(east - inner.at[0]) < inner.size / 2 && Math.abs(north - inner.at[1]) < inner.size / 2;
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const k = row * side + column;
      const [east, north] = [at[0] - size / 2 + column * step, at[1] + size / 2 - row * step];
      positions.set([east, heights[k], -north], k * 3);
      if (row === cells || column === cells || isCovered(east + step / 2, north - step / 2)) continue;
      indices.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface GroundProps {
  landing: LoadedLanding;
  /** Called once every photo is on the ground. */
  onReady: () => void;
}

export function Ground({ landing: { ground, details: { sun, world } }, onReady }: GroundProps) {
  const { gl } = useThree();
  const { squares, heights } = ground;
  const materials = useMemo(() => squares.map((square, k) => newMaterial(square, squares[k - 1], sun, LOOKS[world])), [squares, sun, world]);
  const geometries = useMemo(() => squares.map((square, k) => squareGeometry(heights[k], square, squares[k + 1])), [squares, heights]);

  useEffect(() => {
    let isGone = false;
    const textures: THREE.Texture[] = [];
    const loader = new THREE.TextureLoader().setPath(PHOTO_FOLDER);
    const show = async ({ photo }: Square, k: number) => {
      const texture = await loader.loadAsync(photo);
      if (isGone) {
        texture.dispose();
        return;
      }
      textures.push(texture);
      texture.anisotropy = gl.capabilities.getMaxAnisotropy();
      gl.initTexture(texture);
      const [own, inner] = [materials[k].uniforms, materials[k + 1]?.uniforms];
      own.uPhoto.value = texture;
      own.uHasPhoto.value = 1;
      if (!inner) return;
      inner.uWider.value = texture;
      inner.uHasWider.value = 1;
    };
    Promise.all(squares.map(show))
      .catch(error => console.warn('[SKYPORT] Ground photo unavailable:', error))
      .finally(() => { if (!isGone) onReady(); });
    return () => {
      isGone = true;
      textures.forEach(texture => texture.dispose());
    };
  }, [gl, squares, materials, onReady]);
  useEffect(() => () => geometries.forEach(geometry => geometry.dispose()), [geometries]);
  useEffect(() => () => materials.forEach(material => material.dispose()), [materials]);

  return <>{geometries.map((geometry, k) => <mesh key={k} geometry={geometry} material={materials[k]} receiveShadow />)}</>;
}
