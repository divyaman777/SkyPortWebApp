/** The Moon as it looks from here at this moment: its real phase, and tilted as it stands in the sky. */

import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import type { LocalSky } from '@/lib/tonight/evening';
import { starsToGround } from '@/lib/point/things';

const SIZE = 144; // pixels of the picture
const [MAP_WIDTH, MAP_HEIGHT] = [512, 256];
const MAP = '/textures/moon-small.webp'; // longitude 0 in the middle
/** Sunlight that the Earth throws on its night side. */
const EARTHSHINE = 0.045;

export async function loadMoonMap(): Promise<ImageData> {
  const image = new Image();
  image.src = MAP;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: MAP_WIDTH, height: MAP_HEIGHT });
  const ink = canvas.getContext('2d', { willReadFrequently: true })!;
  ink.drawImage(image, 0, 0, MAP_WIDTH, MAP_HEIGHT);
  return ink.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT);
}

/** Its north pole, longitude 0 and longitude 90° east on ground axes, with the nodding by which we see a little around its edges. */
function axesOfMoon(sky: LocalSky): { north: THREE.Vector3; middle: THREE.Vector3; east: THREE.Vector3 } {
  const { ra, dec, spin } = Astronomy.RotationAxis(Astronomy.Body.Moon, sky.at);
  const [a, d, w] = [ra * 15, dec, spin % 360].map(THREE.MathUtils.degToRad);
  const toGround = starsToGround(sky);
  const north = new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d));
  const node = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0); // where its equator crosses ours
  const middle = node.clone().multiplyScalar(Math.cos(w)).addScaledVector(new THREE.Vector3().crossVectors(north, node), Math.sin(w));
  const east = new THREE.Vector3().crossVectors(north, middle);
  for (const axis of [north, middle, east]) axis.transformDirection(toGround);
  return { north, middle, east };
}

/**
 * Draws it with the zenith at the top.
 * @param moon,sun directions on ground axes
 * @param night 0 by day, when the sky shines in front of its dark side, to 1
 */
export function paintMoon(canvas: HTMLCanvasElement, map: ImageData, sky: LocalSky, moon: THREE.Vector3, sun: THREE.Vector3, night: number): void {
  Object.assign(canvas, { width: SIZE, height: SIZE });
  const ink = canvas.getContext('2d')!;
  const picture = ink.createImageData(SIZE, SIZE);
  const { north, middle, east } = axesOfMoon(sky);
  const toUs = moon.clone().negate();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(moon, -moon.y).normalize();
  const right = new THREE.Vector3().crossVectors(moon, up);
  const spot = new THREE.Vector3();
  const radius = SIZE / 2 - 1;
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const [a, b] = [(column + 0.5 - SIZE / 2) / radius, (SIZE / 2 - row - 0.5) / radius];
      const aside = Math.hypot(a, b);
      if (aside > 1 + 1 / radius) continue;
      spot.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(toUs, Math.sqrt(Math.max(0, 1 - aside * aside)));
      const u = Math.atan2(spot.dot(east), spot.dot(middle)) / (2 * Math.PI) + 0.5;
      const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, spot.dot(north)))) / Math.PI;
      const from = (Math.min(MAP_HEIGHT - 1, Math.floor(v * MAP_HEIGHT)) * MAP_WIDTH + (Math.floor(u * MAP_WIDTH) % MAP_WIDTH)) * 4;
      // Its dust throws light straight back, so a full moon is as bright at the edge as in the middle
      const lit = Math.min(1, Math.max(0, spot.dot(sun)) * 3.2) ** 0.8;
      const light = EARTHSHINE + (1 - EARTHSHINE) * lit;
      const at = (row * SIZE + column) * 4;
      const edge = Math.min(1, Math.max(0, (1 - aside) * radius + 1));
      for (let c = 0; c < 3; c++) picture.data[at + c] = Math.min(255, map.data[from + c] * 1.45 * light);
      picture.data[at + 3] = 255 * edge * Math.max(night, lit);
    }
  }
  ink.putImageData(picture, 0, 0);
}
