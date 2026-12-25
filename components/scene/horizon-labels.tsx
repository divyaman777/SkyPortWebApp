'use client';

/** Compass points around the horizon in the "My Sky" view. */

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useView } from '@/lib/view-store';
import { SceneLabel } from './scene-label';

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const DISTANCE = 0.02;
const NORTH_POLE = new THREE.Vector3(0, 1, 0);

export function HorizonLabels() {
  const group = useRef<THREE.Group>(null);
  const { cameraMode } = useView();

  useFrame(({ camera }) => {
    if (!group.current) return;
    const up = camera.position.clone().normalize();
    const east = new THREE.Vector3().crossVectors(NORTH_POLE, up).normalize();
    const north = new THREE.Vector3().crossVectors(up, east);
    group.current.position.copy(camera.position);
    group.current.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(north, up, east));
  });

  if (cameraMode !== 'sky') return null;
  return (
    <group ref={group}>
      {POINTS.map((point, i) => {
        const azimuth = (i / POINTS.length) * 2 * Math.PI;
        return (
          <SceneLabel key={point} position={[DISTANCE * Math.cos(azimuth), DISTANCE * 0.02, DISTANCE * Math.sin(azimuth)]}>
            <span className={`font-mono text-sm pointer-events-none ${point === 'N' ? 'text-[#FF6B6B]' : 'text-[#00FF41]'}`}>{point}</span>
          </SceneLabel>
        );
      })}
    </group>
  );
}
