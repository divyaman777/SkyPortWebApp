'use client';

/** Sunlight, its shadows, and what the Earth below sends back up, for a rocket above the air. */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sunlitFraction, type Vec3 } from '@/lib/frames';
import { upAt } from '@/lib/starship/globe';
import { rideFrame } from '../ride/ride-frame';
import { frameState } from '../scene/frame-state';
import { createSurroundings } from '../scene/lights';
import { stageFrame } from './stage-frame';

const SHADOW_PIXELS = 2048;
const SUNLIGHT = 3.1;
const SUN_KM = 1.496e8;
const EARTHSHINE = 1.15;
/** Far more than the Moon gives, as in a photo with a long exposure: beside it the stars and the lamps of the cities show. */
const MOONLIGHT = 1.3;
const SURROUNDINGS = { horizon: -0.16, sky: 0.02 };

const UP = new THREE.Vector3(0, 1, 0);
const zenith = new THREE.Vector3();
const lean = new THREE.Quaternion();
const [noon, dusk, night] = [new THREE.Color('#fff3e2'), new THREE.Color('#ff9a55'), new THREE.Color('#cfdcff')];
const [lampAt, moon, backToPad] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];

export function SpaceLight() {
  const { gl, scene } = useThree();
  const lamp = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const surroundings = createSurroundings(gl, SURROUNDINGS);
    scene.environment = surroundings.texture;
    return () => {
      scene.environment = null;
      surroundings.dispose();
    };
  }, [gl, scene]);

  useFrame(() => {
    const { shot } = stageFrame;
    if (!shot || shot.isOnSite || !lamp.current || !rideFrame.shot) return;
    const reach = shot.isStacked ? 95 : 78;
    const { eye, sun } = rideFrame.shot;
    const lit = sunlitFraction(eye.toArray() as Vec3, [sun.x * SUN_KM, sun.y * SUN_KM, sun.z * SUN_KM]);
    upAt(shot.eye, zenith);
    const height = zenith.dot(shot.sun);
    // In the shadow of the Earth the Moon takes over, if it is up
    moon.copy(frameState.moonlight).applyQuaternion(backToPad.copy(shot.padTurn).invert());
    const fullness = moon.length();
    if (fullness > 0) moon.divideScalar(fullness);
    const moonlight = MOONLIGHT * fullness * THREE.MathUtils.smoothstep(moon.dot(zenith), -0.28, -0.1);
    if (lit > 0.02) {
      lamp.current.intensity = SUNLIGHT * lit;
      // Close to the edge of the night it shines through a long stretch of air
      lamp.current.color.copy(dusk).lerp(noon, THREE.MathUtils.smoothstep(height, -0.28, 0.06));
      lampAt.copy(shot.sun);
    } else {
      lamp.current.intensity = moonlight * (1 - lit / 0.02);
      lamp.current.color.copy(night);
      lampAt.copy(moon);
    }
    lamp.current.position.copy(lampAt).multiplyScalar(reach * 3);
    const { shadow } = lamp.current;
    if (shadow.camera.right !== reach) {
      Object.assign(shadow.camera, { left: -reach, right: reach, bottom: -reach, top: reach, near: reach, far: reach * 5 });
      shadow.camera.updateProjectionMatrix();
    }
    shadow.needsUpdate = true;
    scene.environmentRotation.setFromQuaternion(lean.setFromUnitVectors(UP, zenith));
    scene.environmentIntensity = 0.2 + EARTHSHINE * Math.max(0, height) * lit + 0.3 * moonlight * Math.max(0, moon.dot(zenith));
  });

  return (
    <>
      <directionalLight ref={lamp} castShadow shadow-mapSize={[SHADOW_PIXELS, SHADOW_PIXELS]} shadow-autoUpdate={false} shadow-bias={-0.0006} shadow-normalBias={0.08} />
      <ambientLight intensity={0.05} />
    </>
  );
}
