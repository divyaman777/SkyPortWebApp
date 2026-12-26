'use client';

/**
 * Photos of nebulae, star clusters and galaxies on the sky, each at its true
 * place, size and angle. All of them share one small picture; the full photo
 * loads when the telescope turns to it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useLatest } from '@/hooks/use-latest';
import { DEEP_SKY, getDeepSkyObject, photoAxes, photoHalfSize, type DeepSkyObject } from '@/lib/solar/deep-sky';
import { useSolarView } from '@/lib/solar/solar-store';
import { shapeOf } from '@/lib/solar/clouds';
import { Cloud } from './deep-sky-3d/cloud';
import { telescope } from './telescope';

const SMALL_PHOTOS = '/textures/deep-sky/small.webp';
const SKY_DISTANCE = 900;
const AFTER_STARS = -9;
const GRID = { columns: 8, rows: 4 }; // as baked by scripts/build-deep-sky.mjs
const WIDE_BRIGHTNESS = 0.4; // long exposures would outshine the stars around them
const FADE_IN_SECONDS = 0.5;

const VERTEX = /* glsl */ `
  attribute vec2 place; // on the photo, 0 to 1
  varying vec2 vUv;
  varying vec2 vPlace;
  void main() {
    vUv = uv;
    vPlace = place;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uBrightness;
  uniform float uTelescope; // 0 = part of the sky, 1 = the photo itself
  uniform float uOpacity;
  uniform float uCover;     // 1 hides the stars drawn behind, which are in the photo too
  varying vec2 vUv;
  varying vec2 vPlace;
  void main() {
    vec2 toEdge = min(vPlace, 1.0 - vPlace);
    vec2 frame = smoothstep(vec2(0.0), vec2(0.05), toEdge);
    float oval = 1.0 - smoothstep(0.55, 1.0, length(vPlace * 2.0 - 1.0));
    float shown = mix(oval, frame.x * frame.y, uTelescope);
    gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uBrightness, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, uCover) * shown * uOpacity;
  }
`;

function photoMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uMap: { value: null }, uBrightness: { value: WIDE_BRIGHTNESS }, uTelescope: { value: 0 }, uOpacity: { value: 1 }, uCover: { value: 0 } },
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    transparent: false,
    depthTest: false,
    depthWrite: false,
  });
}

/** Part of the picture that holds a photo: left, bottom, width, height. */
type Cell = [number, number, number, number];
const WHOLE: Cell = [0, 0, 1, 1];
const cellOf = (index: number): Cell => [
  (index % GRID.columns) / GRID.columns,
  1 - (Math.floor(index / GRID.columns) + 1) / GRID.rows,
  1 / GRID.columns,
  1 / GRID.rows,
];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** One flat piece of sky per photo. */
function photoGeometry(photos: { object: DeepSkyObject; cell: Cell }[]): THREE.BufferGeometry {
  const [positions, uvs, places, indices]: number[][] = [[], [], [], []];
  photos.forEach(({ object, cell: [left, bottom, width, height] }, n) => {
    const { towards, right, up } = photoAxes(object);
    const [halfWidth, halfHeight] = photoHalfSize(object);
    for (const [u, v] of CORNERS) {
      const [x, y] = [(u * 2 - 1) * halfWidth, (v * 2 - 1) * halfHeight];
      positions.push(...towards.map((t, k) => (t + right[k] * x + up[k] * y) * SKY_DISTANCE));
      uvs.push(left + u * width, bottom + v * height);
      places.push(u, v);
    }
    indices.push(...[0, 1, 2, 0, 2, 3].map(corner => n * 4 + corner));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('place', new THREE.Float32BufferAttribute(places, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Null until it has loaded. */
function usePicture(url: string | null): THREE.Texture | null {
  const [picture, setPicture] = useState<{ url: string; texture: THREE.Texture } | null>(null);
  useEffect(() => {
    if (!url) return;
    let isCancelled = false;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().loadAsync(url).then(texture => {
      if (isCancelled) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      loaded = texture;
      setPicture({ url, texture });
    }).catch(err => console.warn(`[SKYPORT] Photo ${url} unavailable:`, err));
    return () => {
      isCancelled = true;
      loaded?.dispose();
    };
  }, [url]);
  return picture?.url === url ? picture.texture : null;
}

function Photos({ map, geometry, animate }: { map: THREE.Texture; geometry: THREE.BufferGeometry; animate: (material: THREE.ShaderMaterial, step: number) => void }) {
  const material = useMemo(photoMaterial, []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, step) => {
    material.uniforms.uMap.value = map;
    animate(material, step);
  });
  return <mesh geometry={geometry} material={material} renderOrder={AFTER_STARS} frustumCulled={false} raycast={() => null} />;
}

const asPartOfTheSky = ({ uniforms }: THREE.ShaderMaterial) => {
  uniforms.uBrightness.value = THREE.MathUtils.lerp(WIDE_BRIGHTNESS, 1, telescope.share);
  uniforms.uOpacity.value = Math.max(telescope.wideness, 1 - telescope.photoShown) * (1 - telescope.away);
};

function TelescopePhoto({ object }: { object: DeepSkyObject }) {
  const map = usePicture(`/textures/deep-sky/${object.id}.webp`);
  const geometry = useMemo(() => photoGeometry([{ object, cell: WHOLE }]), [object]);
  const fadeIn = useRef(0);
  useEffect(() => { telescope.photoShown = 0; }, []);
  const asPhoto = ({ uniforms }: THREE.ShaderMaterial, step: number) => {
    fadeIn.current = Math.min(1, fadeIn.current + step / FADE_IN_SECONDS);
    uniforms.uBrightness.value = uniforms.uTelescope.value = uniforms.uCover.value = 1;
    telescope.photoShown = Math.min(fadeIn.current, telescope.share);
    // The view in space is drawn over it, and then takes its place
    uniforms.uOpacity.value = telescope.away < 1 ? telescope.photoShown : 0;
  };
  return map && <Photos map={map} geometry={geometry} animate={asPhoto} />;
}

export function DeepSky() {
  const { deepSkyId, showDeepSky } = useSolarView();
  const map = usePicture(showDeepSky || deepSkyId ? SMALL_PHOTOS : null);
  const geometry = useMemo(() => photoGeometry(DEEP_SKY.map((object, index) => ({ object, cell: cellOf(index) }))), []);
  const lastId = useLatest(deepSkyId, deepSkyId !== null); // stays while the camera turns away from it
  const object = lastId ? getDeepSkyObject(lastId) : undefined;
  return (
    <>
      {map && <Photos map={map} geometry={geometry} animate={asPartOfTheSky} />}
      {object && <TelescopePhoto key={object.id} object={object} />}
    </>
  );
}

/** The object the telescope is turned to, in space around the camera. Outside the sky's own turned axes. */
export function NearbyDeepSky() {
  const { deepSkyId } = useSolarView();
  const lastId = useLatest(deepSkyId, deepSkyId !== null);
  return lastId && shapeOf(lastId) ? <Cloud key={lastId} id={lastId} /> : null;
}
