'use client';

/** A rocket on its pad, at its true size, with a person beside it. */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ROCKET_SHAPES, SHUTTLE } from '@/lib/sites/rocket-shapes';
import { useSpacecraft } from '../scene/spacecraft-loader';
import { disposeGeometry } from './models/build-model';
import { buildRocket, buildShuttleStack, orbiterPose } from './models/rocket';
import { buildPerson } from './models/structures';
import { siteFrame } from './site-frame';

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
  const rocket = useMemo(() => buildRocket(ROCKET_SHAPES[id]), [id]);
  useShadowOf(rocket);
  useEffect(() => () => disposeGeometry(rocket), [rocket]);
  return <primitive object={rocket} position={position} />;
}

function Shuttle({ position }: { position: THREE.Vector3 }) {
  const sunlit = useMemo(() => ({ value: 1 }), []);
  const orbiter = useSpacecraft(SHUTTLE.orbiterFile, DETAILED, sunlit)?.root ?? null;
  const pose = useMemo(() => orbiter && orbiterPose(orbiter), [orbiter]);
  const stack = useMemo(buildShuttleStack, []);
  useShadowOf(orbiter);
  useEffect(() => () => disposeGeometry(stack), [stack]);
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
  useEffect(() => () => disposeGeometry(person), [person]);
  return (
    <>
      {ROCKET_SHAPES[id] ? <BuiltRocket id={id} position={position} /> : <Shuttle position={position} />}
      <primitive object={person} position={[position.x + 12, groundY, position.z + 15]} />
    </>
  );
}
