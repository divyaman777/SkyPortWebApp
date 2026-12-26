'use client';

/** 3D models of deep-space craft, loaded only when the camera goes to one. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { getBody, type SolarBody } from '@/lib/solar/bodies';
import { arrival, hostOf } from '@/lib/solar/ephemeris';
import { useSolarView } from '@/lib/solar/solar-store';
import { createSurroundings, HIGH_ORBIT_SURROUNDINGS } from '../scene/lights';
import { useSpacecraft } from '../scene/spacecraft-loader';
import { shownPosition, solarFrame, toScene, toSceneAxes } from './solar-frame';

const SUNLIGHT = 3;
const STARLIGHT = 1.4; // a camera would expose for the dark side as well
const DETAILED = { lite: false, detailed: true };

const [position, front, up, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const sunward = new THREE.Vector3();
const ECLIPTIC_NORTH = new THREE.Vector3(0, 1, 0);
const turn = new THREE.Matrix4();

/** Something for foil and mirrors to reflect. */
export function useStarlight(): void {
  const { gl, scene } = useThree();
  useEffect(() => {
    const target = createSurroundings(gl, HIGH_ORBIT_SURROUNDINGS);
    scene.environment = target.texture;
    scene.environmentIntensity = STARLIGHT;
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);
}

function Model({ body }: { body: SolarBody }) {
  const { file, faces } = body.model!;
  const group = useRef<THREE.Group>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const sunlit = useMemo(() => ({ value: 1 }), []);
  const spacecraft = useSpacecraft(file, DETAILED, sunlit);
  useStarlight();

  useFrame(() => {
    const { days, unitsPerKm } = solarFrame;
    const at = shownPosition(body.id, days);
    const isShaded = faces === 'away-from-sun-line';
    const target = faces === 'sun' || isShaded ? ([0, 0, 0] as Vec3) : shownPosition(faces === 'down' ? hostOf(body.id, days) ?? 'sun' : 'earth', days);
    if (!group.current || !sun.current) return;
    group.current.visible = at !== null && !arrival(body.id, days);
    if (!at || !target) return;
    toScene(at, group.current.position);
    group.current.scale.setScalar(unitsPerKm / 1000);
    // Deep-space craft keep their dish on Earth, Parker keeps its shield to the Sun, orbiters look at the ground
    toSceneAxes(target.map((x, k) => x - at[k]) as Vec3, front).normalize();
    side.crossVectors(front, ECLIPTIC_NORTH).normalize();
    up.crossVectors(side, front);
    if (isShaded) {
      // The Sun belongs under its feet: what was 'up' becomes the way it looks
      sunward.copy(front);
      front.copy(up);
      up.copy(sunward).negate();
    }
    group.current.quaternion.setFromRotationMatrix(turn.makeBasis(front, up, side));
    toSceneAxes(at.map(x => -x) as Vec3, position).normalize();
    sun.current.position.copy(position);
  });

  return (
    <>
      <directionalLight ref={sun} intensity={SUNLIGHT} />
      <group ref={group} visible={false}>{spacecraft && <primitive object={spacecraft.root} />}</group>
    </>
  );
}

export function SpacecraftModels() {
  const { focusId } = useSolarView();
  const body = getBody(focusId);
  return body?.model ? <Model key={body.model.file} body={body} /> : null;
}
