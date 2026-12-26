'use client';

/** A slowly turning 3D model for the panel, for craft that the big view cannot show: nobody publishes where they are. */

import { useMemo } from 'react';
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useView } from '@/lib/view-store';
import { useSpacecraft } from '../scene/spacecraft-loader';
import { useStarlight } from './spacecraft-models';

const FULL_DETAIL = { lite: false, detailed: true };
const FIELD_OF_VIEW = 30;
const TURNS_PER_MINUTE = 2;
/** Room for the corners of a wide craft as it turns. */
const DISTANCE = 1.05 / Math.sin(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));

/** Scaled to a ball of radius 1 around its middle. */
function Portrait({ file }: { file: string }) {
  const sunlit = useMemo(() => ({ value: 1 }), []);
  const spacecraft = useSpacecraft(file, FULL_DETAIL, sunlit);
  const fit = useMemo(() => {
    if (!spacecraft) return null;
    const size = new THREE.Box3().setFromObject(spacecraft.root);
    const middle = size.getCenter(new THREE.Vector3());
    const scale = 2 / size.getSize(new THREE.Vector3()).length();
    return { scale, position: middle.multiplyScalar(-scale) };
  }, [spacecraft]);
  useStarlight();
  return spacecraft && fit && <group scale={fit.scale} position={fit.position}><primitive object={spacecraft.root} /></group>;
}

export function CraftPortrait({ file, name }: { file: string; name: string }) {
  const { reducedMotion } = useView();
  return (
    <div className="h-52 rounded border border-white/10 bg-black overflow-hidden" role="img" aria-label={`3D model of ${name}`}>
      <Canvas dpr={[1, 2]} camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 20, position: [DISTANCE * 0.62, DISTANCE * 0.4, DISTANCE * 0.68] }} gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}>
        <directionalLight position={[3, 4, 5]} intensity={3} />
        <Portrait file={file} />
        <OrbitControls autoRotate={!reducedMotion} autoRotateSpeed={TURNS_PER_MINUTE} enableZoom={false} enablePan={false} />
      </Canvas>
    </div>
  );
}
