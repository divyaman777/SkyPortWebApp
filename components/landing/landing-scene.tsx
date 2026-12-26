'use client';

/** A landing place on another world in 3D: its real ground, its sky and what landed there. */

import { useEffect, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { LoadedLanding } from '@/lib/landing/landing-data';
import { useLandingView } from '@/lib/landing/landing-store';
import { useView } from '@/lib/view-store';
import { useSpacecraft } from '../scene/spacecraft-loader';
import type { LabelBoard } from '../sites/label-board';
import { SiteCamera } from '../sites/site-camera';
import { siteFrame } from '../sites/site-frame';
import { Ground } from './ground';
import { framingOf, type LandedItem } from './landed-stage';
import { MarsSky } from './mars-sky';
import { MoonSky } from './moon-sky';

const DETAILED = { lite: false, detailed: true };
const NEAREST_VIEW_M = 2.2;
const VIEW_SIZE_M = 4096;

function LandedCraft({ file, position, quaternion }: { file: string; position: THREE.Vector3; quaternion: THREE.Quaternion }) {
  const sunlit = useMemo(() => ({ value: 1 }), []);
  const root = useSpacecraft(file, DETAILED, sunlit)?.root ?? null;
  /** The origin of a model is in its middle: this is how far that is above its feet. */
  const height = useMemo(() => (root ? -new THREE.Box3().setFromObject(root).min.y : 0), [root]);
  useEffect(() => {
    siteFrame.areShadowsStale = true;
    return () => { siteFrame.areShadowsStale = true; };
  }, [root]);
  return root && (
    <group position={position} quaternion={quaternion}>
      <primitive object={root} position-y={height} />
    </group>
  );
}

function LabelUpdater({ board, items }: { board: LabelBoard<LandedItem>; items: readonly LandedItem[] }) {
  useFrame(({ camera, size }) => board.update(items, camera, size.width, size.height), -90);
  return null;
}

interface LandingSceneProps {
  landing: LoadedLanding;
  items: readonly LandedItem[];
  board: LabelBoard<LandedItem>;
  onReady: () => void;
}

export function LandingScene({ landing, items, board, onReady }: LandingSceneProps) {
  const { quality } = useView();
  const { craftId, flight } = useLandingView();
  const { details, ground } = landing;
  const framing = useMemo(() => framingOf(items.find(({ key }) => key === craftId) ?? items[0]), [items, craftId]);
  return (
    <Canvas
      camera={{ fov: 42, near: 0.5, far: 200_000 }}
      dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      role="img"
      aria-label={`The ground at ${details.name} in 3D`}
    >
      <SiteCamera framing={framing} flightNumber={flight} sun={details.sun} heightAt={ground.heightAt} size={VIEW_SIZE_M} nearest={NEAREST_VIEW_M} />
      <LabelUpdater board={board} items={items} />
      {details.world === 'mars' ? <MarsSky sun={details.sun} /> : <MoonSky sun={details.sun} earth={details.earth} />}
      <Ground landing={landing} onReady={onReady} />
      {items.map(({ key, file, position, quaternion }) => file && <LandedCraft key={key} file={file} position={position} quaternion={quaternion} />)}
    </Canvas>
  );
}
