'use client';

/** The registry satellites as 3D models, plus the selected one's orbit. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeAttitude, sunTrackingAngle } from '@/lib/attitude';
import { sunlitFraction, type Vec3 } from '@/lib/frames';
import { usePhone } from '@/lib/phone/phone';
import { categoryColors, type Satellite, type SatelliteCategory } from '@/lib/satellite-data';
import { getOrbitPath, getStateVector } from '@/lib/satellite-engine';
import { getFrameDate, getSimDate } from '@/lib/sim-clock';
import { getScaleBlend } from '@/lib/space-scale';
import { getSpacecraftModel } from '@/lib/spacecraft-models';
import { isOverview, useView } from '@/lib/view-store';
import { frameState, toScene } from './frame-state';
import { castSunShadowOn } from './lights';
import { isTap } from './pointer';
import { SpaceLine } from './scene-lines';
import { SceneLabel } from './scene-label';
import { useSpacecraft } from './spacecraft-loader';
import type { SunlitUniform } from './spacecraft-surfaces';

/** Models are drawn far larger than life; they shrink as the camera closes in. */
export const MIN_MODEL_SCALE = 1 / 60;
const FULL_SIZE_DISTANCE = 2;
const TRUE_SCALE_SHRINK = 0.4;

const STATION_SCALE = 1.5;

/** How long the model is, in scene units, once the camera is close to it. */
export function closeUpSize(satellite: Satellite): number {
  const emphasis = satellite.category === 'SPACE_STATION' ? STATION_SCALE : 1;
  return getSpacecraftModel(satellite).span * MIN_MODEL_SCALE * emphasis;
}

const parentRotation = new THREE.Quaternion();
const localSun = new THREE.Vector3();

/** Turn each solar-array joint towards the Sun, outermost joint first. */
function aimSolarArrays(hinges: THREE.Object3D[]): void {
  for (const hinge of hinges) {
    const axis = hinge.userData.sunHinge as 'x' | 'z';
    hinge.parent!.getWorldQuaternion(parentRotation).invert();
    localSun.copy(frameState.sunDirection).applyQuaternion(parentRotation);
    hinge.rotation[axis] = sunTrackingAngle(axis, localSun);
  }
}

interface MarkerProps {
  satellite: Satellite;
  isSelected: boolean;
  onClick: () => void;
  onHover: (satellite: Satellite | null, x: number, y: number) => void;
}

function SatelliteMarker({ satellite, isSelected, onClick, onHover }: MarkerProps) {
  const marker = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const sunlit = useRef<SunlitUniform>({ value: 1 });
  const [hovered, setHovered] = useState(false);
  const { cameraMode } = useView();
  const isPhone = usePhone();

  const color = categoryColors[satellite.category];
  const model = useMemo(() => getSpacecraftModel(satellite), [satellite.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const spacecraft = useSpacecraft(model.file, { lite: model.isOnGlobe, detailed: isSelected }, sunlit.current);
  const isOnBoard = isSelected && (cameraMode === 'earth' || cameraMode === 'cupola');
  const emphasis = satellite.category === 'SPACE_STATION' ? STATION_SCALE : hovered ? 1.2 : 1;

  useFrame(({ camera }) => {
    if (!marker.current || !body.current) return;
    const date = getFrameDate();
    const state = getStateVector(satellite, date);
    marker.current.visible = state !== null && !isOnBoard;
    if (!state) return;

    toScene(state.r, marker.current.position);
    computeAttitude(model.attitude, state, frameState.sunDirection, date, body.current.quaternion);

    const distance = camera.position.distanceTo(marker.current.position);
    const shrink = THREE.MathUtils.lerp(1, TRUE_SCALE_SHRINK, getScaleBlend());
    const scale = Math.max(MIN_MODEL_SCALE, Math.min(1, distance / FULL_SIZE_DISTANCE) * shrink);
    marker.current.scale.setScalar(scale * emphasis);

    sunlit.current.value = sunlitFraction(state.r, frameState.sun);
    if (!spacecraft) return;
    aimSolarArrays(spacecraft.hinges);
    if (isSelected && !isOverview(cameraMode)) castSunShadowOn(marker.current.position, model.span * scale * emphasis);
  });

  // Reset the cursor if this marker unmounts mid-hover (e.g. selection hides others)
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  // On a phone, the sheet names the satellite, and close up the name would cover it
  const isNamedBySheet = isPhone && !isOverview(cameraMode);
  const showLabel = (isSelected && !isOnBoard && !isNamedBySheet) || cameraMode === 'sky';
  return (
    <group ref={marker} visible={false}>
      <group
        ref={body}
        onClick={e => { e.stopPropagation(); if (isTap(e)) onClick(); }}
        onPointerOver={e => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
          onHover(satellite, e.nativeEvent.clientX, e.nativeEvent.clientY);
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
          onHover(null, 0, 0);
        }}
      >
        {spacecraft && <primitive object={spacecraft.root} scale={model.span / spacecraft.metres} dispose={null} />}
        <HitArea />
      </group>
      {isOverview(cameraMode) && <Halo color={color} isBright={hovered || isSelected} />}

      {isSelected && isOverview(cameraMode) && (
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.1, 0.12, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}

      {showLabel && (
        <SceneLabel position={[0, 0.17, 0]}>
          <div className="bg-[rgba(0,0,0,0.8)] border border-[rgba(0,255,65,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap">
            <span className="text-[#00FF41] font-mono">{satellite.name}</span>
          </div>
        </SceneLabel>
      )}
    </group>
  );
}

let haloTexture: THREE.CanvasTexture | null = null;
function getHaloTexture(): THREE.CanvasTexture {
  if (haloTexture) return haloTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.25)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  haloTexture = new THREE.CanvasTexture(canvas);
  return haloTexture;
}

/** A soft glow, so the modelled satellites stand out among thousands of dots. */
function Halo({ color, isBright }: { color: string; isBright: boolean }) {
  return (
    <sprite scale={0.34} raycast={() => null}>
      <spriteMaterial
        map={getHaloTexture()}
        color={color}
        opacity={isBright ? 0.6 : 0.32}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        transparent
      />
    </sprite>
  );
}

/** Invisible, forgiving click target: the models are only a few pixels wide. */
function HitArea() {
  return (
    <mesh>
      <sphereGeometry args={[0.1, 8, 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  );
}

// ─── Orbit of the selected satellite ─────────────────────────

/** Fine enough that the satellite sits on its line even close up. */
const ORBIT_STEPS = 720;
/** Orbits drift slowly; redraw once the clock has moved this far. */
const ORBIT_REFRESH_MS = 20 * 60 * 1000;

export function OrbitPath({ satellite }: { satellite: Satellite }) {
  const { cameraMode } = useView();
  const [drawnFor, setDrawnFor] = useState(getSimDate);

  useFrame(() => {
    const date = getFrameDate();
    if (Math.abs(date.getTime() - drawnFor.getTime()) > ORBIT_REFRESH_MS) setDrawnFor(date);
  });

  // JWST circles the L2 point, not Earth, so it has no closed orbit to draw
  const path = useMemo<Vec3[]>(
    () => (satellite.special ? satellite.special === 'GEOSTATIONARY' : satellite.noradId > 0)
      ? getOrbitPath(satellite, drawnFor, ORBIT_STEPS)
      : [],
    [satellite.noradId, satellite.special, drawnFor],
  );

  if (cameraMode === 'cupola') return null; // nothing but the view out of the window
  const closeUp = !isOverview(cameraMode);
  return <SpaceLine path={path} color={categoryColors[satellite.category]} width={closeUp ? 1.2 : 2} opacity={closeUp ? 0.35 : 0.6} />;
}

// ─── All satellites ──────────────────────────────────────────

interface SatellitesProps {
  satellites: Satellite[];
  selectedSatellite: Satellite | null;
  onSatelliteClick: (satellite: Satellite) => void;
  onSatelliteHover: (satellite: Satellite | null, x: number, y: number) => void;
  filters: Record<SatelliteCategory, boolean>;
}

export function Satellites({
  satellites, selectedSatellite, onSatelliteClick, onSatelliteHover, filters,
}: SatellitesProps) {
  // A selected satellite is shown alone, even one from the full catalogue
  const visible = selectedSatellite
    ? [selectedSatellite]
    : satellites.filter(satellite => filters[satellite.category]);

  return (
    <>
      {selectedSatellite && <OrbitPath satellite={selectedSatellite} />}
      {visible.filter(satellite => satellite.special !== 'MOON').map(satellite => (
        <SatelliteMarker
          key={satellite.id}
          satellite={satellite}
          isSelected={selectedSatellite?.id === satellite.id}
          onClick={() => onSatelliteClick(satellite)}
          onHover={onSatelliteHover}
        />
      ))}
    </>
  );
}
