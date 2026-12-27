'use client';

/** The space station as the ride meets it, in metres and full detail, lit by the Sun and by the Earth below. */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sunTrackingAngle } from '@/lib/attitude';
import { createSurroundings } from '../scene/lights';
import { useSpacecraft } from '../scene/spacecraft-loader';
import type { SunlitUniform } from '../scene/spacecraft-surfaces';
import { rideFrame } from './ride-frame';

const HALF_WIDTH = 62; // metres
const SHADOW_PIXELS = 4096;
const EARTHSHINE = 1.25;
const SURROUNDINGS = { horizon: -0.33, sky: 0.02 };

const UP = new THREE.Vector3(0, 1, 0);
const parentTurn = new THREE.Quaternion();
const [localSun, zenith] = [new THREE.Vector3(), new THREE.Vector3()];

function aimSolarArrays(hinges: THREE.Object3D[], sun: THREE.Vector3): void {
  for (const hinge of hinges) {
    const axis = hinge.userData.sunHinge as 'x' | 'z';
    hinge.parent!.getWorldQuaternion(parentTurn).invert();
    hinge.rotation[axis] = sunTrackingAngle(axis, localSun.copy(sun).applyQuaternion(parentTurn));
  }
}

function SunAndEarthshine() {
  const { gl, scene } = useThree();
  const light = useRef<THREE.DirectionalLight>(null);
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
    if (!shot?.station || !light.current) return;
    light.current.position.copy(shot.sun).multiplyScalar(HALF_WIDTH * 3);
    light.current.shadow.needsUpdate = true;
    zenith.copy(UP).applyQuaternion(shot.station.axes);
    scene.environmentRotation.setFromQuaternion(parentTurn.setFromUnitVectors(UP, zenith));
    scene.environmentIntensity = 0.35 + EARTHSHINE * Math.max(0, zenith.dot(shot.sun));
  });

  const reach = HALF_WIDTH * 1.1;
  return (
    <>
      <directionalLight
        ref={light}
        intensity={3}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[SHADOW_PIXELS, SHADOW_PIXELS]}
        shadow-autoUpdate={false}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      >
        <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, HALF_WIDTH, HALF_WIDTH * 5]} />
      </directionalLight>
      <ambientLight intensity={0.12} />
    </>
  );
}

export function Station({ onReady }: { onReady: () => void }) {
  const body = useRef<THREE.Group>(null);
  const sunlit = useRef<SunlitUniform>({ value: 1 });
  const spacecraft = useSpacecraft('iss', { lite: false, detailed: true }, sunlit.current);
  useEffect(() => { if (spacecraft) onReady(); }, [spacecraft, onReady]);

  useFrame(() => {
    const { shot } = rideFrame;
    if (!body.current || !shot?.station || !spacecraft) return;
    body.current.quaternion.copy(shot.station.axes);
    body.current.updateMatrixWorld(true);
    aimSolarArrays(spacecraft.hinges, shot.sun);
  });

  return (
    <>
      <SunAndEarthshine />
      <group ref={body}>{spacecraft && <primitive object={spacecraft.root} dispose={null} />}</group>
    </>
  );
}
