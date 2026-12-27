'use client';

/** Sunlight whose shadows are sharp wherever the camera looks. */

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SunPlace } from '@/lib/sites/daylight';
import { siteFrame } from './site-frame';

const SHADOW_MAP_SIZE = 4096;
const FARTHEST_SHADOW_M = 1600;
const HILLS_M = 4000; // towards the Sun: hills this far away still throw their shadows here
const BIAS = 0.002; // of the shadowed area's half width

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

export function SunLamp({ color, intensity, direction, nearestShadow = 45 }: SunLampProps) {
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
    const [towardsSun, beyond] = [reach * 3 + HILLS_M, reach * 4];
    lamp.position.copy(direction).multiplyScalar(towardsSun).add(centre);
    lamp.target.updateMatrixWorld();
    const { shadow } = lamp;
    Object.assign(shadow.camera, { left: -reach, right: reach, bottom: -reach, top: reach, near: 1, far: towardsSun + beyond });
    shadow.camera.updateProjectionMatrix();
    // The soft edge looks two pixels of the map aside: less than that, and ground under a low Sun shades itself in stripes
    shadow.normalBias = ((2 * reach) / SHADOW_MAP_SIZE) * 2.3;
    shadow.bias = (-BIAS * reach) / (towardsSun + beyond);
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
    />
  );
}
