'use client';

/** The real ground: satellite and aerial photos over measured heights. */

import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GRID, SIDE, type NearSquare, type Square, type Terrain } from '@/lib/sites/terrain';

const PHOTO_FOLDER = '/textures/sites/';
const BEYOND_M = 90_000;
const NEUTRAL = '#8a8578';

const GRAIN = { satellite: 0.5, aerial: 0.2 };

/** Fine grain where the photo runs out of detail; it carries no information. */
const GRAIN_VERTEX = '#include <common>\nvarying vec2 vGround;';
const GRAIN_FRAGMENT = /* glsl */ `
  #include <common>
  varying vec2 vGround;
  uniform float uGrain;
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float grain(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y) - 0.5;
  }
  // Each layer fades out before it gets finer than the pixels
  float layer(float metres) {
    vec2 p = vGround / metres;
    return grain(p) * (1.0 - smoothstep(0.25, 0.9, max(fwidth(p.x), fwidth(p.y))));
  }`;

/** Around its edge a sharper photo melts into the wide one below, so that no border shows. */
const EDGE_VARIABLES = /* glsl */ `
  uniform sampler2D uWide;
  uniform vec3 uWideSquare;  // centre in x and z, width
  uniform vec3 uSharpSquare;
  uniform float uHasWide;`;
const EDGE_BLEND = /* glsl */ `
  vec2 fromCentre = abs(vGround - uSharpSquare.xy) * 2.0 / uSharpSquare.z;
  float edge = smoothstep(0.8, 0.99, max(fromCentre.x, fromCentre.y)) * uHasWide;
  vec2 wideUv = (vGround - uWideSquare.xy) / uWideSquare.z * vec2(1.0, -1.0) + 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uWide, wideUv).rgb, edge);`;

const inScene = ({ east, north, size }: Square) => new THREE.Vector3(east, -north, size);

/** `userData.setWide` hands it the wide photo once that has loaded. */
function sharpGroundMaterial(square: Square, wideSquare: Square): THREE.MeshStandardMaterial {
  const wide = { value: null as THREE.Texture | null };
  const hasWide = { value: 0 };
  const material = groundMaterial(GRAIN.aerial, shader => {
    Object.assign(shader.uniforms, { uWide: wide, uHasWide: hasWide, uWideSquare: { value: inScene(wideSquare) }, uSharpSquare: { value: inScene(square) } });
    shader.fragmentShader = shader.fragmentShader.replace('uniform float uGrain;', `uniform float uGrain;${EDGE_VARIABLES}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${EDGE_BLEND}`);
  });
  material.customProgramCacheKey = () => 'sharp-ground';
  material.userData.setWide = (texture: THREE.Texture) => {
    wide.value = texture;
    hasWide.value = 1;
  };
  return material;
}

function groundMaterial(grain: number, extend?: (shader: THREE.WebGLProgramParametersWithUniforms) => void): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: NEUTRAL, roughness: 0.97, metalness: 0, envMapIntensity: 0.25 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrain = { value: grain };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', GRAIN_VERTEX)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', GRAIN_FRAGMENT)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1.0 + uGrain * (layer(0.35) + layer(1.7) * 0.9 + layer(7.0) * 0.7 + layer(29.0) * 0.4);');
    extend?.(shader);
  };
  return material;
}

/** `isCovered` leaves out cells of the wide grid under a sharper one. `within` maps the photo of a larger square onto this one. */
function gridGeometry(heights: Float32Array, square: Square, within: Square, isCovered: (row: number, column: number) => boolean = () => false): THREE.BufferGeometry {
  const step = square.size / GRID;
  const [positions, uvs] = [new Float32Array(SIDE * SIDE * 3), new Float32Array(SIDE * SIDE * 2)];
  const indices: number[] = [];
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      const k = row * SIDE + column;
      const [east, north] = [square.east - square.size / 2 + column * step, square.north + square.size / 2 - row * step];
      positions.set([east, heights[k], -north], k * 3);
      uvs.set([(east - within.east) / within.size + 0.5, (north - within.north) / within.size + 0.5], k * 2);
      if (row === GRID || column === GRID || isCovered(row, column)) continue;
      indices.push(k, k + SIDE, k + 1, k + 1, k + SIDE, k + SIDE + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const covers = ({ row, column, cells }: NearSquare) => (r: number, c: number): boolean => {
  const fromSouth = GRID - 1 - r;
  return fromSouth >= row && fromSouth < row + cells && c >= column && c < column + cells;
};

/** Mean colour along the edge of a photo, for the land beyond it. */
function edgeColor(image: CanvasImageSource): THREE.Color {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const sum = [0, 0, 0];
  let count = 0;
  for (let k = 0; k < size * size; k++) {
    const [x, y] = [k % size, Math.floor(k / size)];
    if (x > 0 && y > 0 && x < size - 1 && y < size - 1) continue;
    count++;
    for (let c = 0; c < 3; c++) sum[c] += data[k * 4 + c];
  }
  return new THREE.Color().setRGB(sum[0] / count / 255, sum[1] / count / 255, sum[2] / count / 255, THREE.SRGBColorSpace);
}

interface SiteGroundProps {
  terrain: Terrain;
  /** Called once the wide photo is on the ground. */
  onReady: () => void;
}

export function SiteGround({ terrain, onReady }: SiteGroundProps) {
  const { gl } = useThree();
  const { far, near } = terrain.notes;
  const [beyond, setBeyond] = useState(() => new THREE.Color(NEUTRAL));

  const farMaterial = useMemo(() => groundMaterial(GRAIN.satellite), []);
  const nearMaterials = useMemo(() => near.map(square => (square.photo ? sharpGroundMaterial(square, far) : farMaterial)), [near, far, farMaterial]);
  const farGeometry = useMemo(() => {
    const covered = near.map(covers);
    return gridGeometry(terrain.far, far, far, (row, column) => covered.some(isIn => isIn(row, column)));
  }, [terrain, far, near]);
  const nearGeometries = useMemo(
    () => near.map((square, k) => gridGeometry(terrain.near[k], square, square.photo ? square : far)),
    [terrain, near, far],
  );

  useEffect(() => {
    let isGone = false;
    const loader = new THREE.TextureLoader().setPath(PHOTO_FOLDER);
    const textures: THREE.Texture[] = [];
    const show = async (file: string, material: THREE.MeshStandardMaterial): Promise<THREE.Texture | null> => {
      const texture = await loader.loadAsync(file);
      if (isGone) {
        texture.dispose();
        return null;
      }
      textures.push(texture);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = gl.capabilities.getMaxAnisotropy();
      gl.initTexture(texture);
      material.map = texture;
      material.color.set('#ffffff');
      material.needsUpdate = true;
      return texture;
    };
    const showAll = async () => {
      const wide = await show(far.photo.file, farMaterial);
      if (!wide) return;
      setBeyond(edgeColor(wide.image as CanvasImageSource));
      onReady();
      nearMaterials.forEach(({ userData }) => userData.setWide?.(wide));
      await Promise.all(near.map(({ photo }, k) => (photo ? show(photo.file, nearMaterials[k]) : null)));
    };
    showAll().catch(error => {
      console.warn('[SKYPORT] Ground photo unavailable:', error);
      if (!isGone) onReady();
    });
    return () => {
      isGone = true;
      textures.forEach(texture => texture.dispose());
    };
  }, [gl, far, near, farMaterial, nearMaterials, onReady]);

  useEffect(() => () => { [farGeometry, ...nearGeometries].forEach(geometry => geometry.dispose()); }, [farGeometry, nearGeometries]);
  useEffect(() => () => { [farMaterial, ...nearMaterials].forEach(material => material.dispose()); }, [farMaterial, nearMaterials]);

  const lowestEdge = useMemo(() => Math.min(...Array.from({ length: SIDE }, (_, k) =>
    Math.min(terrain.far[k], terrain.far[GRID * SIDE + k], terrain.far[k * SIDE], terrain.far[k * SIDE + GRID]))), [terrain]);

  return (
    <>
      <mesh geometry={farGeometry} material={farMaterial} receiveShadow />
      {nearGeometries.map((geometry, k) => <mesh key={k} geometry={geometry} material={nearMaterials[k]} receiveShadow />)}
      {/* The land goes on into the haze */}
      <mesh rotation-x={-Math.PI / 2} position={[far.east, lowestEdge - 4, -far.north]}>
        <ringGeometry args={[far.size * 0.49, BEYOND_M, 64]} />
        <meshStandardMaterial color={beyond} roughness={1} envMapIntensity={0.25} />
      </mesh>
    </>
  );
}
