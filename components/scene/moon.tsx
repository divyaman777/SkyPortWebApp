'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { moonOrientation } from '@/lib/attitude';
import { moonAxes, moonPosition, sunlitFraction, type Vec3 } from '@/lib/frames';
import { getFrameDate } from '@/lib/sim-clock';
import { MOON_RADIUS } from '@/lib/space-scale';
import { isOverview, useView } from '@/lib/view-store';
import { frameState, toScene } from './frame-state';
import { isTap } from './pointer';
import { SpaceLine } from './scene-lines';
import { SceneLabel } from './scene-label';

const SIDEREAL_MONTH_MS = 27.32 * 86400000;
const ORBIT_STEPS = 180;
const DAY_MS = 86400000;
/** During a lunar eclipse, sunset light from Earth's rim turns the Moon copper. */
const ECLIPSED = new THREE.Color('#3a1408');
const SUNLIT = new THREE.Color('#ffffff');

/** One month of real positions around `date`. */
function orbitPath(date: Date): Vec3[] {
  return Array.from({ length: ORBIT_STEPS + 1 }, (_, i) =>
    moonPosition(new Date(date.getTime() + (i / ORBIT_STEPS - 0.5) * SIDEREAL_MONTH_MS)));
}

export function Moon({ isSelected, onClick }: { isSelected: boolean; onClick: () => void }) {
  const group = useRef<THREE.Group>(null);
  const globe = useRef<THREE.Mesh>(null);
  const surface = useRef<THREE.MeshLambertMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const { cameraMode } = useView();
  const [pathDay, setPathDay] = useState(0);

  // NASA LROC Moon texture (public domain, from NASA SVS CGI Moon Kit #4720)
  const texture = useMemo(() => {
    const map = new THREE.TextureLoader().load('/moon-texture.jpg');
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(() => {
    const date = getFrameDate();
    const position = moonPosition(date);
    if (group.current) toScene(position, group.current.position);
    if (globe.current) {
      const { pole, primeMeridian } = moonAxes(date);
      moonOrientation(pole, primeMeridian, globe.current.quaternion);
    }
    surface.current?.color.lerpColors(ECLIPSED, SUNLIT, sunlitFraction(position, frameState.sun));

    const day = Math.floor(date.getTime() / DAY_MS);
    if (isSelected && day !== pathDay) setPathDay(day);
  });

  const path = useMemo(() => (pathDay ? orbitPath(new Date(pathDay * DAY_MS)) : []), [pathDay]);
  const inGlobeView = isOverview(cameraMode);

  return (
    <>
      {isSelected && cameraMode !== 'earth' && <SpaceLine path={path} color="#AAAAAA" width={1.5} opacity={0.5} />}

      <group ref={group}>
        <mesh
          ref={globe}
          onClick={e => { e.stopPropagation(); if (isTap(e)) onClick(); }}
          onPointerOver={e => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[MOON_RADIUS, 96, 96]} />
          {/* Lambert: ignores the reflections meant for spacecraft */}
          <meshLambertMaterial ref={surface} map={texture} />
        </mesh>

        {inGlobeView && (
          <mesh raycast={() => null}>
            <sphereGeometry args={[MOON_RADIUS * 1.1, 32, 32]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={isSelected || hovered ? 0.18 : 0.03}
              side={THREE.BackSide}
              depthWrite={false}
            />
          </mesh>
        )}

        {(isSelected || hovered || cameraMode === 'sky') && (
          <SceneLabel position={[0, MOON_RADIUS * 1.6, 0]}>
            <div className="bg-[rgba(0,0,0,0.8)] border border-[rgba(136,136,136,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap">
              <span className="text-[#cccccc] font-mono">MOON</span>
            </div>
          </SceneLabel>
        )}
      </group>
    </>
  );
}
