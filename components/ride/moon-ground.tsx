'use client';

/**
 * The land at the edge of the Moon's disc, from measured heights. It lies over
 * the plain globe, which is drawn a little smaller while the ride is close.
 * The pictures come from scripts/build-ride-moon.mjs.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MOON_STRIP } from '@/lib/ride/moon-strip.mjs';
import { getBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import type { Vec3 } from '@/lib/frames';
import { MOON_RADIUS_KM } from '@/lib/space-scale';
import { solarFrame, toScene, toSceneAxes } from '../solar/solar-frame';
import { rideFrame } from './ride-frame';

export type MoonSide = 'east' | 'west';

const { lonSpan, latSpan, meshColumns, meshRows, heightStep } = MOON_STRIP;
const rad = THREE.MathUtils.degToRad;
const MOON = getBody('moon')!;
/** Seen from farther away the strip is no better than the globe. */
const SHOWN_BELOW_KM = 60_000;

const VERTEX = /* glsl */ `
  uniform mat3 uTurn; // Moon's axes -> scene axes
  attribute vec3 up;
  attribute vec3 east;
  varying vec2 vUv;
  varying vec3 vUp;
  varying vec3 vEast;
  varying vec3 vToEye;
  void main() {
    vUv = uv;
    vUp = uTurn * up;
    vEast = uTurn * east;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vToEye = -(transpose(mat3(viewMatrix)) * seen.xyz);
    gl_Position = projectionMatrix * seen;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uColour;
  uniform sampler2D uSlope;        // sine of the slope from west to east
  uniform sampler2D uHorizonEast;  // height of the horizon, 0 to 45 degrees
  uniform sampler2D uHorizonWest;
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vUp;
  varying vec3 vEast;
  varying vec3 vToEye;
  const float QUARTER_TURN = 0.7853982;
  const float SUN_RADIUS = 0.00465;

  void main() {
    vec3 up = normalize(vUp);
    vec3 east = normalize(vEast);
    float slope = clamp(texture2D(uSlope, vUv).r * 2.0 - 1.0, -0.95, 0.95);
    vec3 normal = normalize(up * sqrt(1.0 - slope * slope) - east * slope);

    float sunHeight = asin(clamp(dot(up, uSun), -1.0, 1.0));
    float horizon = (dot(east, uSun) > 0.0 ? texture2D(uHorizonEast, vUv).r : texture2D(uHorizonWest, vUv).r) * QUARTER_TURN;
    float light = smoothstep(-SUN_RADIUS, SUN_RADIUS * 3.0, sunHeight - horizon);

    // The lunar-Lambert law. With the Sun behind the camera, dust hides its own relief; seen from the side, the relief
    // comes out. The share of each follows from the angle between Sun and camera (McEwen 1991, Icarus 92, 298)
    vec3 eye = normalize(vToEye);
    float toSun = max(0.0, dot(normal, uSun));
    float toEye = max(0.02, dot(normal, eye));
    float phase = degrees(acos(clamp(dot(eye, uSun), -1.0, 1.0)));
    float dust = clamp(1.0 + phase * (-0.019 + phase * (2.42e-4 - phase * 1.46e-6)), 0.0, 1.0);
    float shade = dust * 2.0 * toSun / (toSun + toEye) + (1.0 - dust) * toSun;

    // The map of its colours is printed flat; this gives back the difference between dark and bright land
    float grey = pow(texture2D(uColour, vUv).r * 3.2, 1.35) / 3.2;
    vec3 ground = grey * vec3(1.03, 1.0, 0.955);
    vec3 color = ground * (shade * light + 0.006);
    // Fades into the globe at its edges
    vec2 fromEdge = min(vUv, 1.0 - vUv) * vec2(${lonSpan.toFixed(1)}, ${latSpan.toFixed(1)});
    gl_FragColor = vec4(color, smoothstep(0.0, 1.2, min(fromEdge.x, fromEdge.y)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

async function readHeights(side: MoonSide): Promise<Int16Array> {
  const response = await fetch(`/data/ride/moon-${side}.heights`);
  if (!response.ok || !response.body) throw new Error(`Heights of the Moon's ${side} answered with ${response.status}`);
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const heights = new Int16Array(bytes);
  for (let i = 1; i < heights.length; i++) heights[i] += heights[i - 1]; // stored as differences
  return heights;
}

/** In km, Moon's axes (x towards the Earth, y north), from the middle of the strip. */
function stripGeometry(heights: Int16Array, middle: number, centre: THREE.Vector3): THREE.BufferGeometry {
  const count = meshColumns * meshRows;
  const [positions, ups, easts, uvs] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2)];
  const [up, east, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i++) {
    const [u, v] = [(i % meshColumns) / (meshColumns - 1), Math.floor(i / meshColumns) / (meshRows - 1)];
    const lon = rad(middle + (u - 0.5) * lonSpan);
    const lat = rad((0.5 - v) * latSpan);
    up.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)).toArray(ups, i * 3);
    east.set(-Math.sin(lon), 0, -Math.cos(lon)).toArray(easts, i * 3);
    point.copy(up).multiplyScalar(MOON_RADIUS_KM + (heights[i] * heightStep) / 1000).sub(centre).toArray(positions, i * 3);
    uvs.set([u, v], i * 2);
  }
  const indices = new Uint32Array((meshColumns - 1) * (meshRows - 1) * 6);
  let k = 0;
  for (let row = 0; row < meshRows - 1; row++) {
    for (let column = 0; column < meshColumns - 1; column++) {
      const a = row * meshColumns + column;
      const c = a + meshColumns;
      indices.set([a, c, a + 1, a + 1, c, c + 1], k);
      k += 6;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('up', new THREE.BufferAttribute(ups, 3));
  geometry.setAttribute('east', new THREE.BufferAttribute(easts, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

const createMaterial = () => new THREE.ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  transparent: true,
  uniforms: {
    uTurn: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(1, 0, 0) },
    uColour: { value: null }, uSlope: { value: null }, uHorizonEast: { value: null }, uHorizonWest: { value: null },
  },
});

/** Unpacked away from the main thread: the largest has 33 million points. */
async function loadPicture(name: string, isColour: boolean, anisotropy: number): Promise<THREE.Texture> {
  const image = await new THREE.ImageBitmapLoader().setOptions({ colorSpaceConversion: 'none' }).loadAsync(`/textures/ride/moon-${name}.webp`);
  const texture = new THREE.Texture(image, undefined, undefined, undefined, undefined, undefined, isColour ? THREE.RGBAFormat : THREE.RedFormat);
  texture.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.flipY = false;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

const [north, prime, across, position, offset] = Array.from({ length: 5 }, () => new THREE.Vector3());
const turn = new THREE.Matrix4();

/** @param onReady once it can be drawn, or cannot be had */
export function MoonGround({ side, isSharp, onReady }: { side: MoonSide; isSharp: boolean; onReady: (isThere: boolean) => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const gl = useThree(state => state.gl);
  const material = useMemo(createMaterial, []);
  const middle = MOON_STRIP[side];
  const centre = useMemo(() => new THREE.Vector3(Math.cos(rad(middle)), 0, -Math.sin(rad(middle))).multiplyScalar(MOON_RADIUS_KM), [middle]);

  useEffect(() => {
    let isCurrent = true;
    const made: { dispose: () => void }[] = [material];
    const picture = async (uniform: string, name: string, isColour = false) => {
      const texture = await loadPicture(`${side}-${name}`, isColour, gl.capabilities.getMaxAnisotropy());
      made.push(texture);
      if (!isCurrent) { texture.dispose(); return; }
      material.uniforms[uniform].value = texture;
      gl.initTexture(texture);
    };
    const surface = async () => {
      const geometry = stripGeometry(await readHeights(side), middle, centre);
      made.push(geometry);
      if (isCurrent && mesh.current) mesh.current.geometry = geometry;
    };
    Promise.all([
      surface(), picture('uColour', 'colour', true), picture('uSlope', isSharp ? 'slope' : 'slope-half'),
      picture('uHorizonEast', 'horizon-east'), picture('uHorizonWest', 'horizon-west'),
    ]).then(() => {
      if (!isCurrent || !mesh.current) return;
      mesh.current.userData.isReady = true;
      onReady(true);
    }).catch(err => {
      console.warn('[SKYPORT] The ride flies over the plain Moon:', err);
      if (isCurrent) onReady(false);
    });
    return () => { isCurrent = false; made.forEach(thing => thing.dispose()); };
  }, [side, isSharp, middle, centre, material, gl, onReady]);

  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = false;
    const { days, unitsPerKm } = solarFrame;
    const moon = positionOf('moon', days);
    if (!moon || !mesh.current.userData.isReady || rideFrame.moonDistanceKm > SHOWN_BELOW_KM) return;
    const axes = axesOf(MOON, days);
    toSceneAxes(axes.north, north);
    toSceneAxes(axes.prime, prime);
    turn.makeBasis(prime, north, across.crossVectors(prime, north));
    toScene(moon, position).add(offset.copy(centre).applyMatrix4(turn).multiplyScalar(unitsPerKm));
    mesh.current.position.copy(position);
    mesh.current.quaternion.setFromRotationMatrix(turn);
    mesh.current.scale.setScalar(unitsPerKm);
    material.uniforms.uTurn.value.setFromMatrix4(turn);
    toSceneAxes(moon.map(x => -x) as Vec3, material.uniforms.uSun.value).normalize();
    mesh.current.visible = true;
  });

  return <mesh ref={mesh} material={material} frustumCulled={false} visible={false} />;
}
