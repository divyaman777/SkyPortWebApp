'use client';

/** A rocket on its pad, at its true size, with a person beside it. */

import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { ROCKET_SHAPES, SHUTTLE } from '@/lib/sites/rocket-shapes';
import { useSpacecraft } from '../scene/spacecraft-loader';
import { buildPerson } from './models/person';
import { buildRocket, disposeRocket } from './models/rocket';
import { loadNasaHardware } from './models/rocket/nasa-hardware';
import { buildShuttleStack, orbiterPose } from './models/rocket/shuttle';
import { SLS_HARDWARE } from './models/rocket/sls';
import { addObstacle, obstacleOf } from './obstacles';
import { siteFrame } from './site-frame';

/** From the middle of the stack to the orbiter's belly and the far side of the tank. */
const SHUTTLE_REACH_M = 12;
const DETAILED = { lite: false, detailed: true };

interface RocketProps { id: string; position: THREE.Vector3 }

/** Shadows are only drawn again when asked for. */
function useShadowOf(object: THREE.Object3D | null): void {
  useEffect(() => {
    siteFrame.areShadowsStale = true;
    return () => { siteFrame.areShadowsStale = true; };
  }, [object]);
}

function BuiltRocket({ id, position }: RocketProps) {
  const rocket = useMemo(() => buildRocket(id), [id]);
  useShadowOf(rocket);
  useEffect(() => () => disposeRocket(rocket), [rocket]);
  useEffect(() => {
    const { radius, bottom, top } = obstacleOf(rocket);
    return addObstacle({ x: position.x, z: position.z, radius, bottom: bottom + position.y, top: top + position.y });
  }, [rocket, position]);
  return <primitive object={rocket} position={position} />;
}

/** Pipes, brackets and engines of the Space Launch System. Until they arrive, or if they never do, its walls stand alone. */
function SlsHardware({ position }: { position: THREE.Vector3 }) {
  const [hardware, setHardware] = useState<THREE.Group | null>(null);
  useShadowOf(hardware);
  useEffect(() => {
    let isGone = false;
    let loaded: THREE.Group | null = null;
    loadNasaHardware(SLS_HARDWARE).then(group => {
      loaded = group;
      if (isGone) disposeRocket(group);
      else setHardware(group);
    }, error => console.warn('[sites] NASA\'s SLS hardware did not load', error));
    return () => {
      isGone = true;
      if (loaded) disposeRocket(loaded);
    };
  }, []);
  return hardware && <primitive object={hardware} position={position} />;
}

function Shuttle({ position }: { position: THREE.Vector3 }) {
  const sunlit = useMemo(() => ({ value: 1 }), []);
  const orbiter = useSpacecraft(SHUTTLE.orbiterFile, DETAILED, sunlit)?.root ?? null;
  const pose = useMemo(() => orbiter && orbiterPose(orbiter), [orbiter]);
  const stack = useMemo(buildShuttleStack, []);
  useShadowOf(orbiter);
  useEffect(() => () => disposeRocket(stack), [stack]);
  useEffect(() => addObstacle({ x: position.x, z: position.z, radius: SHUTTLE_REACH_M, bottom: position.y, top: position.y + SHUTTLE.height }), [position]);
  return (
    <group position={position}>
      <primitive object={stack} />
      {orbiter && pose && <primitive object={orbiter} position={pose.position} quaternion={pose.quaternion} />}
    </group>
  );
}

interface PadRocketProps extends RocketProps {
  /** The ground beside the launch mount, where the person stands. */
  groundY: number;
}

export function PadRocket({ id, position, groundY }: PadRocketProps) {
  const person = useMemo(buildPerson, []);
  useEffect(() => () => person.geometry.dispose(), [person]);
  return (
    <>
      {ROCKET_SHAPES[id] ? <BuiltRocket id={id} position={position} /> : <Shuttle position={position} />}
      {id === SLS_HARDWARE && <SlsHardware position={position} />}
      <primitive object={person} position={[position.x + 12, groundY, position.z + 15]} />
    </>
  );
}
