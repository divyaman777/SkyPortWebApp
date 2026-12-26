'use client';

/** The Sun's worlds as globes, drawn only once they are large enough to be more than a dot. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { BODIES, getBody, moonsOf, radiusKm, type SolarBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import { RING_FROM_KM, RING_TO_KM, loadRings } from '@/lib/solar/ring-data';
import { getSolarView } from '@/lib/solar/solar-store';
import { pixelRadius, solarFrame, toScene, toSceneAxes } from './solar-frame';
import { createWorldMaterial, MAX_SHADOWS } from './world-material';

const SUN_RADIUS_KM = 695700;
const SMALLEST_PX = 1.1;
const TEXTURE_FROM_PX = 5;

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

const textures = new Map<string, Promise<THREE.Texture>>();
function loadMap(name: string, anisotropy: number): Promise<THREE.Texture> {
  const url = name.startsWith('/') ? name : `/textures/solar/${name}.webp`;
  let texture = textures.get(url);
  if (!texture) {
    texture = new THREE.TextureLoader().loadAsync(url).then(map => {
      map.colorSpace = name.includes('masks') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = anisotropy;
      return map;
    });
    texture.catch(() => textures.delete(url));
    textures.set(url, texture);
  }
  return texture;
}

/** What can stand between a world and the Sun: its planet, and its moons. */
const blockersOf = (body: SolarBody): SolarBody[] => {
  const parent = body.parent ? [getBody(body.parent)!] : [];
  return [...parent, ...moonsOf(body.id)];
};

const [north, prime, side, position] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const turn = new THREE.Matrix4();

function World({ body, geometry }: { body: SolarBody; geometry: THREE.BufferGeometry }) {
  const mesh = useRef<THREE.Mesh>(null);
  const maxAnisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy());
  const look = LOOKS[body.id] ?? (body.kind === 'comet' ? NUCLEUS : AIRLESS);
  const material = useMemo(() => {
    const kind = body.id === 'earth' ? 'earth' : body.id === 'saturn' ? 'ringed' : 'plain';
    const created = createWorldMaterial(kind);
    const { uniforms } = created;
    uniforms.uLimb.value = look.limb ?? 0.6;
    if (look.air) uniforms.uAir.value.setRGB(...look.air);
    if (look.color) uniforms.uColor.value.setRGB(...look.color);
    else uniforms.uColor.value.set(body.color).multiplyScalar(0.45);
    return created;
  }, [body, look]);
  useEffect(() => () => material.dispose(), [material]);

  const blockers = useMemo(() => blockersOf(body), [body]);
  const radii = useMemo(() => {
    const mean = radiusKm(body) ?? 1;
    const [a, b, c] = body.facts.radiiKm ?? [mean, mean, mean];
    return new THREE.Vector3(a, c, b); // the mesh's y axis is the pole
  }, [body]);
  const largest = Math.max(radii.x, radii.y, radii.z);

  /** Loads the map the view asks for, once the world is worth it. */
  const updateMap = () => {
    const { uniforms, userData } = material;
    const wantsHidden = body.hiddenMap && getSolarView().underClouds;
    const name = body.id === 'earth' ? '/textures/earth-day-4k.jpg' : wantsHidden ? body.hiddenMap!.map : body.map ?? '';
    if (name === userData.map) return;
    userData.map = name;
    if (!name) { uniforms.uHasMap.value = 0; return; }
    const show = (texture: THREE.Texture, uniform: string) => {
      if (userData.map !== name) return;
      uniforms[uniform].value = texture;
      uniforms.uHasMap.value = 1;
    };
    const warn = (err: unknown) => console.warn(`[SKYPORT] No picture of ${body.name}:`, err);
    loadMap(name, maxAnisotropy).then(texture => show(texture, 'uMap')).catch(warn);
    if (body.id === 'earth') loadMap('/textures/earth-masks-4k.jpg', maxAnisotropy).then(texture => show(texture, 'uMasks')).catch(warn);
    if (body.id === 'saturn') loadRings().then(texture => { uniforms.uRings.value = texture; }).catch(warn);
  };

  useFrame(() => {
    if (!mesh.current) return;
    const { days, unitsPerKm } = solarFrame;
    const centre = positionOf(body.id, days);
    mesh.current.visible = false;
    if (!centre) return;
    toScene(centre, position);
    const size = pixelRadius(largest, position.length());
    if (size < SMALLEST_PX) return;
    if (size > TEXTURE_FROM_PX) updateMap();

    const axes = axesOf(body, days);
    toSceneAxes(axes.north, north);
    toSceneAxes(axes.prime, prime);
    side.crossVectors(prime, north);
    turn.makeBasis(prime, north, side);

    const { uniforms } = material;
    uniforms.uTurn.value.setFromMatrix4(turn);
    uniforms.uShape.value.copy(radii).divideScalar(largest);
    toSceneAxes(centre.map(x => -x) as Vec3, uniforms.uSun.value).normalize();
    uniforms.uSunAngle.value = SUN_RADIUS_KM / Math.hypot(...centre);
    if (body.id === 'saturn') {
      uniforms.uRingNormal.value.copy(north);
      uniforms.uRingSpan.value.set(RING_FROM_KM / largest, RING_TO_KM / largest);
    }
    updateShadows(uniforms, centre);

    mesh.current.position.copy(position);
    mesh.current.quaternion.setFromRotationMatrix(turn);
    mesh.current.scale.copy(radii).multiplyScalar(unitsPerKm);
    mesh.current.visible = true;
  });

  /** The nearest few bodies that may cast a shadow here. */
  const updateShadows = (uniforms: Record<string, THREE.IUniform>, centre: Vec3) => {
    let count = 0;
    const towardsSun = Math.hypot(...centre);
    for (const blocker of blockers) {
      if (count === MAX_SHADOWS) break;
      const at = positionOf(blocker.id, solarFrame.days);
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
  };

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}

const GLOBE_KINDS = ['planet', 'dwarf', 'moon', 'asteroid', 'comet'];

export function Worlds() {
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 128, 80), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return BODIES.filter(body => GLOBE_KINDS.includes(body.kind) && radiusKm(body) !== null)
    .map(body => <World key={body.id} body={body} geometry={geometry} />);
}
