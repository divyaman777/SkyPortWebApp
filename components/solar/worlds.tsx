'use client';

/** The Sun's worlds as globes, drawn only once they are large enough to be more than a dot. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BODIES, radiusKm, type SolarBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { loadRings } from '@/lib/solar/ring-data';
import { getSolarView } from '@/lib/solar/solar-store';
import { pixelRadius, solarFrame, toScene } from './solar-frame';
import { halfAxesOf, lightWorld, surfaceOf } from './world-light';
import { loadMap } from './world-maps';

const SMALLEST_PX = 1.1;
const TEXTURE_FROM_PX = 5;

const position = new THREE.Vector3();

function World({ body, geometry, sizeOf }: { body: SolarBody; geometry: THREE.BufferGeometry; sizeOf?: (id: string) => number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const maxAnisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy());
  const material = useMemo(() => surfaceOf(body), [body]);
  useEffect(() => () => material.dispose(), [material]);

  const radii = useMemo(() => halfAxesOf(body), [body]);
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

    lightWorld(material, body, days, mesh.current.quaternion);
    mesh.current.position.copy(position);
    mesh.current.scale.copy(radii).multiplyScalar(unitsPerKm * (sizeOf?.(body.id) ?? 1));
    mesh.current.visible = true;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}

const GLOBE_KINDS = ['planet', 'dwarf', 'moon', 'asteroid', 'comet'];

interface WorldsProps {
  /** Only these; all of them if it is left out. */
  ids?: readonly string[];
  /** Share of its true size at which a globe is drawn, where something finer covers it. */
  sizeOf?: (id: string) => number;
}

export function Worlds({ ids, sizeOf }: WorldsProps) {
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 128, 80), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return BODIES.filter(body => GLOBE_KINDS.includes(body.kind) && radiusKm(body) !== null && (!ids || ids.includes(body.id)))
    .map(body => <World key={body.id} body={body} geometry={geometry} sizeOf={sizeOf} />);
}
