'use client';

/** Sunlight whose shadows are sharp wherever the camera looks. */

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SunPlace } from '@/lib/sites/daylight';
import { siteFrame } from './site-frame';

const SHADOW_MAP_SIZE = 2048;
const FARTHEST_SHADOW_M = 1600;

export function sunDirection({ azimuth, altitude }: SunPlace, out = new THREE.Vector3()): THREE.Vector3 {
  const [a, h] = [THREE.MathUtils.degToRad(azimuth), THREE.MathUtils.degToRad(altitude)];
  return out.set(Math.cos(h) * Math.sin(a), Math.sin(h), -Math.cos(h) * Math.cos(a));
}

interface SunLampProps {
  color: THREE.Color;
  intensity: number;
  direction: THREE.Vector3;
  /** Half the width of the smallest area that gets shadows, metres: the smaller, the sharper up close. */
  nearestShadow?: number;
}

export function SunLamp({ color, intensity, direction, nearestShadow = 70 }: SunLampProps) {
  const sunLight = useRef<THREE.DirectionalLight>(null);
  const shadowed = useRef({ centre: new THREE.Vector3(Infinity, 0, 0), reach: 0 });
  useFrame(() => {
    const lamp = sunLight.current;
    if (!lamp) return;
    const reach = THREE.MathUtils.clamp(siteFrame.distance * 0.85, nearestShadow, FARTHEST_SHADOW_M);
    const { centre } = shadowed.current;
    const isOff = centre.distanceTo(siteFrame.target) > reach * 0.12 || Math.abs(reach / shadowed.current.reach - 1) > 0.12;
    if (!isOff && !siteFrame.areShadowsStale) return;
    siteFrame.areShadowsStale = false;
    centre.copy(siteFrame.target);
    shadowed.current.reach = reach;
    lamp.target.position.copy(centre);
    lamp.position.copy(direction).multiplyScalar(reach * 3).add(centre);
    lamp.target.updateMatrixWorld();
    const { shadow } = lamp;
    Object.assign(shadow.camera, { left: -reach, right: reach, bottom: -reach, top: reach, near: reach * 0.2, far: reach * 7 });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = (reach / SHADOW_MAP_SIZE) * 2.4;
    shadow.needsUpdate = true;
  }, -40);
  return (
    <directionalLight
      ref={sunLight}
      color={color}
      intensity={intensity}
      castShadow
      shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
      shadow-autoUpdate={false}
      shadow-bias={-0.0003}
    />
  );
}
