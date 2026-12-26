'use client';

/** What bare metal and foil have to mirror at a landing place, and the light it throws on them. */

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/** `sky` is left out where there is no air: then it is black. */
export function useSurroundings(ground: THREE.Color, sky?: THREE.Color): void {
  const { gl, scene } = useThree();
  useEffect(() => {
    const surroundings = new THREE.Scene();
    const half = (color: THREE.Color, from: number) =>
      new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16, 0, Math.PI * 2, from, Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
    const halves = [half(ground, Math.PI / 2), ...(sky ? [half(sky, 0)] : [])];
    surroundings.add(...halves);
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(surroundings, 0.03);
    generator.dispose();
    halves.forEach(({ geometry, material }) => { geometry.dispose(); material.dispose(); });
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, ground, sky]);
}
