'use client';

/** Things pinned to the ground. All of them live inside the rotating Earth group. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { registerPresence, subscribePresence, type ActiveUser } from '@/lib/presence';
import { getObserverLocation, useObserver } from '@/lib/observer-location';
import { isOverview, useView } from '@/lib/view-store';
import { latLonToVector3 } from './frame-state';
import { MergedLines } from './scene-lines';
import { SceneLabel } from './scene-label';

// Borders are baked by scripts/build-earth-borders.mjs, so they render
// instantly with the Earth: no runtime fetch.
import borderData from '@/lib/earth-borders.json';

const BORDER_RADIUS = 2.01;
const GRID_RADIUS = 2.005;
const MARKER_RADIUS = 2.015;

const BORDERS = (borderData.rings as [number, number][][])
  .map(ring => ring.map(([lon, lat]) => latLonToVector3(lat, lon, BORDER_RADIUS)));

const GRID = (() => {
  const strokes: THREE.Vector3[][] = [];
  const range = (from: number, to: number, step: number) =>
    Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  for (const lat of range(-60, 60, 30)) {
    strokes.push(range(-180, 180, 5).map(lon => latLonToVector3(lat, lon, GRID_RADIUS)));
  }
  for (const lon of range(-180, 150, 30)) {
    strokes.push(range(-90, 90, 5).map(lat => latLonToVector3(lat, lon, GRID_RADIUS)));
  }
  return strokes;
})();

/** Country borders and the lat/lon grid: bold on Holo, a faint overlay on the real Earth. */
export function BordersAndGrid() {
  const { earthStyle, cameraMode } = useView();
  const isHolo = earthStyle === 'holo';
  // From a spacecraft there are no lines on the ground
  if (!isHolo && !isOverview(cameraMode)) return null;
  return (
    <>
      <MergedLines strokes={BORDERS} color="#40E0D0" width={isHolo ? 1.2 : 0.8} opacity={isHolo ? 0.9 : 0.28} isMark />
      {isHolo && <MergedLines strokes={GRID} color="#1a3a4a" width={0.5} opacity={0.4} isMark />}
    </>
  );
}

/** The user's own position. */
export function ObserverMarker() {
  const observer = useObserver();
  const { cameraMode } = useView();
  const pin = useRef<THREE.Group>(null);

  // Other visitors only ever see the coarse, IP-based location, never a
  // precise one the user chose for "My Sky"
  useEffect(() => {
    let cancelled = false;
    let unregister: (() => void) | null = null;
    getObserverLocation().then(location => {
      if (location && !cancelled) unregister = registerPresence(location.lat, location.lon);
    });
    return () => {
      cancelled = true;
      unregister?.();
    };
  }, []);

  const placement = useMemo(() => {
    if (!observer) return null;
    const position = latLonToVector3(observer.lat, observer.lon, MARKER_RADIUS);
    const outwards = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      position.clone().normalize(),
    );
    return { position, outwards };
  }, [observer]);

  useFrame(({ clock }) => {
    pin.current?.scale.setScalar(0.8 + Math.sin(clock.elapsedTime * 4) * 0.2);
  });

  if (!placement || !isOverview(cameraMode)) return null;

  return (
    <group position={placement.position} quaternion={placement.outwards}>
      <group ref={pin}>
        <mesh position={[0, 0.012, 0]}>
          <octahedronGeometry args={[0.01, 0]} />
          <meshBasicMaterial color="#FF4444" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.012, 0.016, 16]} />
          <meshBasicMaterial color="#FF4444" transparent opacity={0.5} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <SceneLabel position={[0, 0.05, 0]}>
        <div className="bg-[rgba(0,0,0,0.85)] border border-[rgba(255,68,68,0.4)] px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
          <span className="text-[#FF6B6B] font-mono">YOU</span>
        </div>
      </SceneLabel>
    </group>
  );
}

/** Other people using the app right now. */
export function UserPresenceDots() {
  const { cameraMode } = useView();
  const [users, setUsers] = useState<ActiveUser[]>([]);
  useEffect(() => subscribePresence(setUsers), []);

  const dots = useMemo(() => users.map((user, i) => ({
    key: `${user.lat.toFixed(1)}-${user.lon.toFixed(1)}-${i}`,
    position: latLonToVector3(user.lat, user.lon, MARKER_RADIUS),
  })), [users]);

  if (!isOverview(cameraMode)) return null;
  return (
    <>
      {dots.map(dot => (
        <mesh key={dot.key} position={dot.position}>
          <sphereGeometry args={[0.006, 6, 6]} />
          <meshBasicMaterial color="#E0E0E0" transparent opacity={0.75} />
        </mesh>
      ))}
    </>
  );
}
