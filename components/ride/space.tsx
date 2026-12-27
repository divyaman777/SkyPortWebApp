'use client';

/** Everything beyond the Earth: stars, the Moon, Saturn and the nebula, drawn as in the solar system view. */

import { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { NEBULA_ID } from '@/lib/ride/director';
import { smoothSteps } from '@/lib/ride/curves';
import { startOf, type ActId } from '@/lib/ride/film';
import { loadSolarData } from '@/lib/solar/ephemeris';
import { MILKY_WAY_BRIGHTNESS, MilkyWay, STAR_BRIGHTNESS, useStars } from '../scene/sky';
import { Cloud } from '../solar/deep-sky-3d/cloud';
import { SaturnRings } from '../solar/saturn-rings';
import { SKY_TURN } from '../solar/solar-frame';
import { SunDisc } from '../solar/sun';
import { telescope } from '../solar/telescope';
import { Worlds } from '../solar/worlds';
import { BehindSaturn } from './behind-saturn';
import { MoonGround, type MoonSide } from './moon-ground';
import { rideFrame } from './ride-frame';

const NEAR_WORLDS = ['moon', 'saturn', 'titan', 'rhea', 'dione', 'tethys', 'enceladus', 'mimas', 'iapetus', 'jupiter', 'venus', 'mars'] as const;

/** Between two worlds nothing dazzles the camera: [first and last second of the way, film time]. */
const OPEN_SPACE = [
  [startOf('saturn') + 0.6, startOf('saturn') + 4.4], [startOf('nebula') + 0.6, startOf('nebula') + 4], [startOf('home') + 0.8, startOf('home') + 4],
];
const openness = (time: number): number => Math.max(...OPEN_SPACE.map(([from, to]) => smoothSteps(time, from, from + 1.2) * (1 - smoothSteps(time, to - 1.4, to))));

/** Next to something in sunlight, a camera that is set for it sees few stars. */
function starlight(): number {
  const { shot, altitudeKm, moonDistanceKm } = rideFrame;
  if (!shot) return 0;
  return nearbyStarlight(shot.act, altitudeKm, moonDistanceKm) + openness(shot.time) * 1.3;
}

function nearbyStarlight(act: ActId, altitudeKm: number, moonDistanceKm: number): number {
  if (act === 'saturn' || act === 'nebula') return 0.8;
  if (moonDistanceKm < 20_000) return 0.2;
  const aboveAir = smoothSteps(altitudeKm, 60, 260);
  return aboveAir * (0.22 + 0.33 * smoothSteps(altitudeKm, 2000, 40_000));
}

export function Sky() {
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material } = useStars(pixelRatio);
  const milkyWay = useRef({ value: 0 });
  useFrame(() => {
    const light = starlight() * (1 - telescope.away);
    // Its picture is too coarse for a long lens
    milkyWay.current.value = MILKY_WAY_BRIGHTNESS * light * smoothSteps(rideFrame.shot?.fov ?? 0, 18, 46);
    material.uniforms.uBrightness.value = STAR_BRIGHTNESS * light;
  });
  return (
    <>
      <group quaternion={SKY_TURN}>
        <MilkyWay brightness={milkyWay.current} />
        {stars && <points geometry={stars} material={material} renderOrder={-10} frustumCulled={false} raycast={() => null} />}
      </group>
      <Cloud id={NEBULA_ID} />
    </>
  );
}

/** Lower than the deepest valley at the edge of the Moon, so that the globe never sticks out of the finer ground. */
const SUNKEN_MOON = 0.996;

interface FarWorldsProps { moonSide: MoonSide | null; isSharp: boolean; onMoonReady: () => void }

/** @param moonSide of the Moon, as soon as it is known where the ride passes it */
export function FarWorlds({ moonSide, isSharp, onMoonReady }: FarWorldsProps) {
  const group = useRef<THREE.Group>(null);
  const hasMoonGround = useRef(false);
  useEffect(() => {
    loadSolarData().catch(err => console.warn('[SKYPORT] No moons around Saturn:', err));
  }, []);
  useFrame(() => { if (group.current) group.current.visible = telescope.away < 0.6; });
  const moonReady = useCallback((isThere: boolean) => { hasMoonGround.current = isThere; onMoonReady(); }, [onMoonReady]);
  const sizeOf = useCallback((id: string) => (id === 'moon' && hasMoonGround.current && rideFrame.moonDistanceKm < 30_000 ? SUNKEN_MOON : 1), []);
  return (
    <group ref={group}>
      <SunDisc />
      <Worlds ids={NEAR_WORLDS} sizeOf={sizeOf} />
      {moonSide && <MoonGround side={moonSide} isSharp={isSharp} onReady={moonReady} />}
      <SaturnRings />
      <BehindSaturn />
    </group>
  );
}
