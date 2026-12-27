/** What a world looks like at a given time: its surface, which way it is turned, the sunlight on it, and shadows that fall on it. */

import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { getBody, moonsOf, radiusKm, type SolarBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import { RING_FROM_KM, RING_TO_KM } from '@/lib/solar/ring-data';
import { toSceneAxes } from './solar-frame';
import { createWorldMaterial, MAX_SHADOWS } from './world-material';

const SUN_RADIUS_KM = 695700;

/** Limb darkening and air per world; the rest look like our Moon. */
interface Look { limb?: number; air?: [number, number, number]; color?: [number, number, number] }
const AIRLESS: Look = {};
const NUCLEUS: Look = { color: [0.105, 0.1, 0.095] }; // darker than coal; a little lighter here, or there would be nothing to see
const LOOKS: Record<string, Look> = {
  venus: { limb: 0.9, air: [0.25, 0.24, 0.2], color: [0.4, 0.389, 0.371] }, // R, V, B reflectivity ratio
  earth: { limb: 0.85, air: [0.25, 0.5, 1] },
  mars: { limb: 0.7, air: [0.16, 0.12, 0.09] },
  jupiter: { limb: 0.9 }, saturn: { limb: 0.85 },
  uranus: { limb: 0.85, air: [0.05, 0.1, 0.12] }, neptune: { limb: 0.85, air: [0.05, 0.09, 0.16] },
  titan: { limb: 0.9, air: [0.3, 0.2, 0.07], color: [0.31, 0.236, 0.055] }, // PIA14602
  pluto: { air: [0.02, 0.03, 0.05] },
};

export function surfaceOf(body: SolarBody): THREE.ShaderMaterial {
  const look = LOOKS[body.id] ?? (body.kind === 'comet' ? NUCLEUS : AIRLESS);
  const material = createWorldMaterial(body.id === 'earth' ? 'earth' : body.id === 'saturn' ? 'ringed' : 'plain');
  const { uniforms } = material;
  uniforms.uLimb.value = look.limb ?? 0.6;
  if (look.air) uniforms.uAir.value.setRGB(...look.air);
  if (look.color) uniforms.uColor.value.setRGB(...look.color);
  else uniforms.uColor.value.set(body.color).multiplyScalar(0.45);
  return material;
}

/** Half-axes in km, for a mesh whose y axis is the pole. */
export function halfAxesOf(body: SolarBody): THREE.Vector3 {
  const mean = radiusKm(body) ?? 1;
  const [a, b, c] = body.facts.radiiKm ?? [mean, mean, mean];
  return new THREE.Vector3(a, c, b);
}

/** What can stand between a world and the Sun: its planet, and its moons. */
const blockers = new Map<string, SolarBody[]>();
function blockersOf(body: SolarBody): SolarBody[] {
  let found = blockers.get(body.id);
  if (!found) {
    found = [...(body.parent ? [getBody(body.parent)!] : []), ...moonsOf(body.id)];
    blockers.set(body.id, found);
  }
  return found;
}

/** The nearest few bodies that may cast a shadow here. */
function updateShadows(uniforms: Record<string, THREE.IUniform>, body: SolarBody, centre: Vec3, largest: number, days: number): void {
  let count = 0;
  const towardsSun = Math.hypot(...centre);
  for (const blocker of blockersOf(body)) {
    if (count === MAX_SHADOWS) break;
    const at = positionOf(blocker.id, days);
    if (!at) continue;
    const offset = at.map((x, k) => x - centre[k]) as Vec3;
    const along = -(offset[0] * centre[0] + offset[1] * centre[1] + offset[2] * centre[2]) / towardsSun;
    const aside = Math.sqrt(Math.max(0, Math.hypot(...offset) ** 2 - along ** 2));
    const radius = radiusKm(blocker)!;
    if (along <= 0 || aside > largest + radius + (along * SUN_RADIUS_KM) / towardsSun) continue;
    toSceneAxes(offset, side).divideScalar(largest);
    uniforms.uShadows.value[count++].set(side.x, side.y, side.z, radius / largest);
  }
  uniforms.uShadowCount.value = count;
}

const [north, prime, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const turn = new THREE.Matrix4();

/** Sets the light on a world for a moment, and writes how it is turned into `out`. */
export function lightWorld(material: THREE.ShaderMaterial, body: SolarBody, days: number, out: THREE.Quaternion): void {
  const centre = positionOf(body.id, days);
  if (!centre) return;
  const axes = axesOf(body, days);
  toSceneAxes(axes.north, north);
  toSceneAxes(axes.prime, prime);
  side.crossVectors(prime, north);
  turn.makeBasis(prime, north, side);
  out.setFromRotationMatrix(turn);

  const radii = halfAxesOf(body);
  const largest = Math.max(radii.x, radii.y, radii.z);
  const { uniforms } = material;
  uniforms.uTurn.value.setFromMatrix4(turn);
  uniforms.uShape.value.copy(radii).divideScalar(largest);
  toSceneAxes(centre.map(x => -x) as Vec3, uniforms.uSun.value).normalize();
  uniforms.uSunAngle.value = SUN_RADIUS_KM / Math.hypot(...centre);
  if (body.id === 'saturn') {
    uniforms.uRingNormal.value.copy(north);
    uniforms.uRingSpan.value.set(RING_FROM_KM / largest, RING_TO_KM / largest);
  }
  updateShadows(uniforms, body, centre, largest, days);
}
