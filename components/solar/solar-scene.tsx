'use client';

/** The solar system in 3D. Its parts are in this folder; this wires them together. */

import { useEffect, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { loadSolarData } from '@/lib/solar/ephemeris';
import { useView } from '@/lib/view-store';
import { MILKY_WAY_BRIGHTNESS, MilkyWay, STAR_BRIGHTNESS, useStars } from '../scene/sky';
import { AsteroidBelt } from './asteroid-belt';
import { CometTails } from './comet-tails';
import { DeepSky, NearbyDeepSky } from './deep-sky';
import { Orbits } from './orbits';
import { SaturnRings } from './saturn-rings';
import { SignalBeams } from './signal-beams';
import { SolarCamera } from './solar-camera';
import { SKY_TURN } from './solar-frame';
import type { LabelBoard } from './solar-labels';
import { SpacecraftModels } from './spacecraft-models';
import { Sun } from './sun';
import { telescope, WIDE_FOV } from './telescope';
import { Worlds } from './worlds';

const DIMMED = 0.75; // stars and Milky Way step back behind the planets

const TURNED_AWAY = 0.55; // of the way to the telescope's target

/** The solar system itself, which is out of the way while the telescope is in use. */
function Nearby({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => { if (group.current) group.current.visible = telescope.share < TURNED_AWAY; });
  return <group ref={group}>{children}</group>;
}

function Stars() {
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material } = useStars(pixelRatio);
  const milkyWay = useRef({ value: MILKY_WAY_BRIGHTNESS * DIMMED });
  useFrame(() => {
    milkyWay.current.value = MILKY_WAY_BRIGHTNESS * DIMMED * telescope.wideness;
    material.uniforms.uBrightness.value = STAR_BRIGHTNESS * DIMMED * (1 - telescope.away);
  });
  return (
    <group quaternion={SKY_TURN}>
      <MilkyWay brightness={milkyWay.current} />
      {stars && <points geometry={stars} material={material} renderOrder={-10} frustumCulled={false} raycast={() => null} />}
      <DeepSky />
    </group>
  );
}

function LabelUpdater({ board }: { board: LabelBoard }) {
  useFrame(({ camera, size }) => board.update(camera, size.width, size.height), -90);
  return null;
}

export function SolarScene({ board }: { board: LabelBoard }) {
  const { quality } = useView();
  useEffect(() => {
    loadSolarData().catch(err => console.warn('[SKYPORT] Moons, comets and spacecraft unavailable:', err));
  }, []);
  return (
    <Canvas
      camera={{ fov: WIDE_FOV, near: 0.002, far: 1e13 }}
      dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true, toneMapping: THREE.NeutralToneMapping }}
      role="img"
      aria-label="The solar system at its true scale"
    >
      <color attach="background" args={['#000000']} />
      <SolarCamera />
      <LabelUpdater board={board} />
      <Stars />
      <NearbyDeepSky />
      <Nearby>
        <Sun />
        <Worlds />
        <SaturnRings />
        <Orbits />
        <AsteroidBelt />
        <CometTails />
        <SignalBeams />
        <SpacecraftModels />
      </Nearby>
    </Canvas>
  );
}
