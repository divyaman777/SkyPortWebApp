'use client';

import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { EARTH_RADIUS } from '@/lib/space-scale';

const OCCLUDER_RADIUS = EARTH_RADIUS * 0.99; // surface markers must not hide themselves
const ray = new THREE.Vector3();

export function isBehindEarth(eye: THREE.Vector3, point: THREE.Vector3): boolean {
  ray.subVectors(point, eye);
  const t = THREE.MathUtils.clamp(-eye.dot(ray) / ray.lengthSq(), 0, 1);
  return ray.multiplyScalar(t).add(eye).lengthSq() < OCCLUDER_RADIUS * OCCLUDER_RADIUS;
}

/** An HTML label pinned to a 3D position, hidden while Earth is in the way. */
export function SceneLabel({ position, children }: {
  position?: [number, number, number];
  children: ReactNode;
}) {
  const anchor = useRef<THREE.Group>(null);
  const content = useRef<HTMLDivElement>(null);
  const world = useRef(new THREE.Vector3());

  useFrame(({ camera }) => {
    if (!anchor.current || !content.current) return;
    anchor.current.getWorldPosition(world.current);
    content.current.style.visibility = isBehindEarth(camera.position, world.current) ? 'hidden' : 'visible';
  });

  return (
    <group ref={anchor} position={position}>
      {/* Below the panels (z-30). Clicks pass through to the globe; a label that
          has its own buttons turns pointer events back on for them. */}
      <Html center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={content}>{children}</div>
      </Html>
    </group>
  );
}
