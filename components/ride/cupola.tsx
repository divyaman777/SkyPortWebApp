'use client';

/** Inside the Cupola, lit by the Earth below and by the Sun wherever it reaches in. Metres, station's axes. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createSurroundings } from '../scene/lights';
import { createCupola } from './cupola-model';
import { rideFrame } from './ride-frame';

const EARTHLIGHT = new THREE.Color('#9cc4ff');
const LAMPS = new THREE.Color('#ffe9cf');
/** The Earth fills the view below; above is the dim station. */
const SURROUNDINGS = { horizon: -0.12, sky: 0.09 };
const back = new THREE.Quaternion();
const sun = new THREE.Vector3();

/** Rays towards the Sun, spread over its glow. */
const RAYS = [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]];
const ray = new THREE.Raycaster();
const aside = new THREE.Vector3();
let sunShare = 1;

/** How much of the Sun shines in through the panes, 0 to 1: everywhere else are walls. */
export const sunShareInCupola = (): number => (rideFrame.shot?.cupola ? sunShare : 1);

export function Cupola() {
  const model = useMemo(createCupola, []);
  const walls = useMemo(() => model.root.children.filter(part => part instanceof THREE.Mesh && part.material !== model.glass), [model]);
  useEffect(() => model.dispose, [model]);
  const [sunlight, sky, below] = [useRef<THREE.DirectionalLight>(null), useRef<THREE.HemisphereLight>(null), useRef<THREE.PointLight>(null)];

  const { gl, scene } = useThree();
  useEffect(() => {
    const surroundings = createSurroundings(gl, SURROUNDINGS);
    scene.environment = surroundings.texture;
    return () => {
      scene.environment = null;
      surroundings.dispose();
    };
  }, [gl, scene]);

  useFrame(() => {
    const { shot } = rideFrame;
    if (!shot?.cupola || !shot.station || !sunlight.current || !sky.current || !below.current) return;
    sun.copy(shot.sun).applyQuaternion(back.copy(shot.station.axes).invert());
    sunlight.current.position.copy(sun).multiplyScalar(6);
    const free = RAYS.filter(([x, y]) => {
      ray.set(shot.cupola!, aside.set(sun.x + x, sun.y + y, sun.z + x).normalize());
      return ray.intersectObjects(walls, false).length === 0;
    });
    sunShare = free.length / RAYS.length;
    const day = Math.max(0.03, sun.y);
    sky.current.intensity = 0.25 + 1.2 * day;
    scene.environmentIntensity = 0.15 + 1.5 * day;
    below.current.intensity = 1.1 * day;
    model.glass.uniforms.uSun.value.copy(sun);
    model.glass.uniforms.uEarthlight.value.copy(EARTHLIGHT).multiplyScalar(0.25 + day);
  });

  return (
    <>
      <primitive object={model.root} dispose={null} />
      <hemisphereLight ref={sky} color={LAMPS} groundColor={EARTHLIGHT} />
      <pointLight ref={below} position={[0.2, -0.9, 0]} color={EARTHLIGHT} distance={4} decay={1.6} />
      <directionalLight ref={sunlight} intensity={5} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.01}>
        <orthographicCamera attach="shadow-camera" args={[-1.8, 1.8, 1.8, -1.8, 1, 12]} />
      </directionalLight>
    </>
  );
}
