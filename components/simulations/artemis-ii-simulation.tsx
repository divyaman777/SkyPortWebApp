'use client';

/**
 * Replays Artemis II on JPL's recorded trajectory. Playback drives the whole
 * scene through the shared clock, so Earth's rotation, the Moon, the Sun and
 * the satellites are all where they were during the mission.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARTEMIS_COLOR,
  MISSION_DURATION_HOURS,
  PERILUNE_KM,
  SIM_HOURS_PER_SECOND,
  clampHour,
  dateAtHour,
  formatMET,
  getCurrentPhase,
  getVelocity,
  hourAtDate,
  loadTrajectory,
  orionScenePosition,
  orionStateAt,
  trajectoryIndex,
  type TrajectoryPoint,
} from '@/lib/artemis-data';
import { moonPosition, sunlitFraction, type Vec3 } from '@/lib/frames';
import { usePhone } from '@/lib/phone/phone';
import { setSimTimeOverride } from '@/lib/sim-clock';
import { getScaleBlend } from '@/lib/space-scale';
import { isOverview, useView } from '@/lib/view-store';
import { frameState } from '@/components/scene/frame-state';
import { MIN_MODEL_SCALE } from '@/components/scene/satellites';
import { isTap } from '@/components/scene/pointer';
import { SpaceLine } from '@/components/scene/scene-lines';
import { SceneLabel } from '@/components/scene/scene-label';
import { castSunShadowOn } from '@/components/scene/lights';
import { useSpacecraft } from '@/components/scene/spacecraft-loader';
import type { SunlitUniform } from '@/components/scene/spacecraft-surfaces';

// ─── Orion Spacecraft wrapper with click/select ────────────

const NOSE = new THREE.Vector3(0, 1, 0);
/** Wing tip to wing tip in the globe view, scene units. */
const ORION_SPAN = 0.62;
/** The same, once the camera is close to it. */
export const ORION_SIZE = ORION_SPAN * MIN_MODEL_SCALE;
const awayFromSun = new THREE.Vector3();

type MissionStatus = 'REPLAY' | 'COMPLETE';

function OrionSpacecraft({ trajectory, elapsed, isSelected, onClick, status }: {
  trajectory: TrajectoryPoint[];
  elapsed: { current: number };
  isSelected: boolean;
  onClick?: () => void;
  status: MissionStatus;
}) {
  const craft = useRef<THREE.Group>(null);
  const attitude = useRef<THREE.Group>(null);
  const sunlit = useRef<SunlitUniform>({ value: 1 });
  const [hovered, setHovered] = useState(false);
  const { cameraMode } = useView();
  const isPhone = usePhone();
  const spacecraft = useSpacecraft('orion', { lite: false, detailed: true }, sunlit.current);

  useFrame(({ camera }) => {
    if (!craft.current || !attitude.current) return;
    const { r } = orionStateAt(trajectory, elapsed.current);
    craft.current.position.set(...orionScenePosition(r, moonPosition(dateAtHour(elapsed.current))));

    const distance = camera.position.distanceTo(craft.current.position);
    const shrink = THREE.MathUtils.lerp(1, 0.4, getScaleBlend());
    const scale = Math.max(MIN_MODEL_SCALE, Math.min(1, distance / 2) * shrink) * (hovered ? 1.15 : 1);
    craft.current.scale.setScalar(scale);
    if (isSelected && !isOverview(cameraMode)) castSunShadowOn(craft.current.position, ORION_SPAN * scale);

    sunlit.current.value = sunlitFraction(r, frameState.sun);

    // Orion coasts with its tail to the Sun, which lights the solar wings
    attitude.current.quaternion.setFromUnitVectors(NOSE, awayFromSun.copy(frameState.sunDirection).negate());
  });

  // Reset the cursor if we unmount mid-hover (e.g. simulation toggled off)
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  return (
    <group ref={craft}>
      <group
        ref={attitude}
        visible={cameraMode !== 'earth'}
        onClick={e => { e.stopPropagation(); if (isTap(e)) onClick?.(); }}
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
        {spacecraft && <primitive object={spacecraft.root} scale={ORION_SPAN / spacecraft.metres} dispose={null} />}
        {isOverview(cameraMode) && (
          <mesh>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshBasicMaterial color={ARTEMIS_COLOR} transparent depthWrite={false} opacity={isSelected ? 0.15 : 0.06} />
          </mesh>
        )}
      </group>

      {isSelected && isOverview(cameraMode) && (
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.22, 0.25, 32]} />
          <meshBasicMaterial color={ARTEMIS_COLOR} transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Parked at the end of the flight, it would cover the splashdown marker */}
      {isSelected && cameraMode !== 'earth' && !(status === 'COMPLETE' && isOverview(cameraMode)) && (
        isPhone ? isOverview(cameraMode) && <OrionName /> : <OrionLabel elapsed={elapsed} status={status} />
      )}
    </group>
  );
}

const LABEL_REFRESH_MS = 200;

/** On a phone, the sheet says the rest. */
function OrionName() {
  return <SceneLabel position={[0, 0.35, 0]}><span className="font-sans text-[12px] font-semibold text-[#8db8ff] [text-shadow:0_0_4px_#000,0_0_8px_#000]">Orion</span></SceneLabel>;
}

function OrionLabel({ elapsed, status }: { elapsed: { current: number }; status: MissionStatus }) {
  const [hours, setHours] = useState(elapsed.current);
  useEffect(() => {
    const interval = setInterval(() => setHours(elapsed.current), LABEL_REFRESH_MS);
    return () => clearInterval(interval);
  }, [elapsed]);
  const phase = getCurrentPhase(hours);

  return (
    <SceneLabel position={[0, 0.45, 0]}>
      <div className="bg-[rgba(0,0,0,0.9)] border border-[rgba(68,138,255,0.5)] px-2.5 py-2 rounded text-[10px] whitespace-nowrap font-mono">
        <div className="flex items-center gap-1.5 mb-1">
          <span className="text-[#448AFF] font-bold">ORION MPCV</span>
          <span className={`w-1.5 h-1.5 rounded-full bg-[#448AFF] ${status === 'REPLAY' ? 'animate-pulse' : ''}`} />
          <span className="text-[#448AFF]">{status}</span>
        </div>
        <div className="text-muted-foreground">{phase.name}</div>
        <div className="flex items-center gap-3 mt-0.5">
          <span className="text-foreground">{getVelocity(hours).toFixed(1)} km/s</span>
          <span className="text-[#448AFF]">{formatMET(hours)}</span>
        </div>
      </div>
    </SceneLabel>
  );
}

// ─── Waypoint Markers ──────────────────────────────────────

function WaypointMarker({ point, label, sublabel, color }: {
  point: TrajectoryPoint;
  label: string;
  sublabel: string;
  color: string;
}) {
  const marker = useRef<THREE.Group>(null);
  useFrame(() => { marker.current?.position.set(...orionScenePosition(point.r, point.moon)); });

  return (
    <group ref={marker}>
      <mesh raycast={() => null}>
        <octahedronGeometry args={[0.06, 0]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} />
      </mesh>
      <SceneLabel position={[0, 0.22, 0]}>
        <div className="text-center whitespace-nowrap font-mono pointer-events-none">
          <div className="text-[10px] font-bold" style={{ color }}>{label}</div>
          <div className="text-[10px] text-muted-foreground">{sublabel}</div>
        </div>
      </SceneLabel>
    </group>
  );
}

// ─── Trajectory line ───────────────────────────────────────

/** Rebuilding the lines is costly, so the split moves on every few points. */
const SPLIT_STEP = 4;

function TrajectoryLines({ trajectory, elapsed }: { trajectory: TrajectoryPoint[]; elapsed: { current: number } }) {
  const [split, setSplit] = useState(() => trajectoryIndex(trajectory, elapsed.current));
  useFrame(() => {
    const index = trajectoryIndex(trajectory, elapsed.current);
    if (Math.abs(index - split) >= SPLIT_STEP) setSplit(index);
  });

  const section = useCallback((from: number, to: number) => {
    const points = trajectory.slice(from, to);
    return {
      path: points.map(point => point.r),
      project: (r: Vec3, out: THREE.Vector3, i: number) => out.set(...orionScenePosition(r, points[i].moon)),
    };
  }, [trajectory]);
  const travelled = useMemo(() => section(0, split + 1), [section, split]);
  const remaining = useMemo(() => section(split, trajectory.length), [section, split, trajectory]);

  return (
    <>
      <SpaceLine {...travelled} color={ARTEMIS_COLOR} width={2.5} opacity={0.9} />
      <SpaceLine {...remaining} color={ARTEMIS_COLOR} width={2} opacity={0.35} dashed dashSize={0.4} gapSize={0.3} />
    </>
  );
}

// ─── Main Component ────────────────────────────────────────

const NOTIFY_MS = 250; // the parent re-renders the whole page on every update

interface ArtemisSimulationProps {
  onElapsedUpdate: (hours: number) => void;
  onOrionClick?: () => void;
  isOrionSelected: boolean;
  isPlayback: boolean;
}

export function ArtemisSimulation({ onElapsedUpdate, onOrionClick, isOrionSelected, isPlayback }: ArtemisSimulationProps) {
  const [trajectory, setTrajectory] = useState<TrajectoryPoint[] | null>(null);
  const elapsed = useRef(MISSION_DURATION_HOURS);
  const lastNotified = useRef(0);

  useEffect(() => {
    let cancelled = false;
    loadTrajectory().then(points => { if (!cancelled) setTrajectory(points); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    elapsed.current = isPlayback ? 0 : clampHour(hourAtDate(new Date()));
    onElapsedUpdate(elapsed.current);
    if (!isPlayback) return;
    setSimTimeOverride(dateAtHour(0));
    return () => setSimTimeOverride(null);
  }, [isPlayback, onElapsedUpdate]);

  // Runs before the frame clock is latched, so the whole scene sees this date
  useFrame((_, delta) => {
    if (!isPlayback || !trajectory) return;
    elapsed.current = clampHour(elapsed.current + Math.min(delta, 0.25) * SIM_HOURS_PER_SECOND);
    setSimTimeOverride(dateAtHour(elapsed.current));

    const now = performance.now();
    if (now - lastNotified.current >= NOTIFY_MS || elapsed.current === MISSION_DURATION_HOURS) {
      lastNotified.current = now;
      onElapsedUpdate(elapsed.current);
    }
  }, -200);

  const { trueScale } = useView();
  const isPhone = usePhone();
  const farthest = useMemo(
    () => trajectory?.reduce((best, point) => (Math.hypot(...point.r) > Math.hypot(...best.r) ? point : best)),
    [trajectory],
  );
  if (!trajectory || !farthest) return null;

  return (
    <>
      <TrajectoryLines trajectory={trajectory} elapsed={elapsed} />
      <OrionSpacecraft
        trajectory={trajectory}
        elapsed={elapsed}
        isSelected={isOrionSelected}
        onClick={onOrionClick}
        status={isPlayback ? 'REPLAY' : 'COMPLETE'}
      />
      {/* At true distances, and on a phone, launch and splashdown are the same few pixels */}
      {!trueScale && !isPhone && <WaypointMarker point={trajectory[0]} label="DEPART" sublabel="KSC LC-39B" color="#00FF41" />}
      <WaypointMarker point={farthest} label="LUNAR FLYBY" sublabel={`${PERILUNE_KM.toLocaleString('en-US')} km`} color="#FFFFFF" />
      {!isPhone && <WaypointMarker point={trajectory[trajectory.length - 1]} label="SPLASHDOWN" sublabel="Pacific Ocean" color="#00D4FF" />}
    </>
  );
}
