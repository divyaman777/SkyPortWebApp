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
import { setSimTimeOverride } from '@/lib/sim-clock';
import { getScaleBlend } from '@/lib/space-scale';
import { isOverview, useView } from '@/lib/view-store';
import { followSunlight, type SunlitUniform } from '@/components/scene/eclipse-shading';
import { frameState } from '@/components/scene/frame-state';
import { solarCells } from '@/components/scene/satellite-models';
import { MIN_MODEL_SCALE } from '@/components/scene/satellites';
import { SpaceLine } from '@/components/scene/scene-lines';
import { SceneLabel } from '@/components/scene/scene-label';

// ─── Orion MPCV 3D Model ──────────────────────────────────
// Accurate model based on NASA specs:
// Crew Module (truncated cone, 5.02m base), Spacecraft Adapter,
// European Service Module (cylinder, 4.5m dia), 4 X-config solar wings (19m span),
// AJ10-190 engine nozzle, auxiliary thrusters, S-band/Ka-band antennas

function OrionModel() {
  // Artemis Orion's crew module backshell is dark mirror-silver thermal tile,
  // not white — with the brown AVCOAT ablative heat shield below it
  const tileSilver = { color: '#7f858c', roughness: 0.2, metalness: 0.95, emissive: '#33363b', emissiveIntensity: 0.12 };
  const avcoat = { color: '#5a4331', roughness: 0.75, metalness: 0.15, emissive: '#241a12', emissiveIntensity: 0.15 };
  const esmSilver = { color: '#c3c6cb', roughness: 0.3, metalness: 0.8, emissive: '#54565a', emissiveIntensity: 0.1 };
  const cells = { color: '#12213c', roughness: 0.25, metalness: 0.65, emissive: '#091223', emissiveIntensity: 0.3 };

  return (
    <group scale={1.8}>
      {/* Crew Module — truncated cone, dark silver tile */}
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.02, 0.055, 0.07, 40]} />
        <meshStandardMaterial {...tileSilver} />
      </mesh>
      {/* AVCOAT heat shield — brown ablative disc with a slight curve */}
      <mesh position={[0, 0.022, 0]}>
        <cylinderGeometry args={[0.055, 0.052, 0.006, 40]} />
        <meshStandardMaterial {...avcoat} />
      </mesh>
      {/* Forward bay cover + docking ring */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.012, 0.019, 0.015, 40]} />
        <meshStandardMaterial {...esmSilver} />
      </mesh>
      <mesh position={[0, 0.108, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.011, 0.0018, 8, 18]} />
        <meshStandardMaterial color="#9a9da2" roughness={0.3} metalness={0.8} />
      </mesh>
      {/* Crew windows — 4 dark panes near the apex */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((angle, i) => (
        <mesh key={`win-${i}`} position={[Math.sin(angle) * 0.03, 0.078, Math.cos(angle) * 0.03]} rotation={[0.42, angle, 0, 'YXZ']}>
          <boxGeometry args={[0.009, 0.006, 0.0015]} />
          <meshStandardMaterial color="#0a0f14" roughness={0.1} metalness={0.9} emissive="#05080c" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* Side hatch */}
      <mesh position={[0.038, 0.052, 0]} rotation={[0, 0, -0.45]}>
        <cylinderGeometry args={[0.009, 0.009, 0.002, 12]} />
        <meshStandardMaterial color="#6a7077" roughness={0.3} metalness={0.9} />
      </mesh>
      {/* Crew Module Adapter */}
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.055, 0.048, 0.02, 40]} />
        <meshStandardMaterial {...esmSilver} roughness={0.45} />
      </mesh>
      {/* ESM — silver MLI cylinder */}
      <mesh position={[0, -0.035, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 0.06, 40]} />
        <meshStandardMaterial {...esmSilver} />
      </mesh>
      {/* White radiator band around the ESM */}
      <mesh position={[0, -0.028, 0]}>
        <cylinderGeometry args={[0.0485, 0.0485, 0.03, 40, 1, true]} />
        <meshStandardMaterial color="#e8eaec" roughness={0.45} metalness={0.2} emissive="#6f7173" emissiveIntensity={0.08} side={THREE.DoubleSide} />
      </mesh>
      {/* 4 Solar Array Wings — X-config, each with 3 segmented panels */}
      {[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map((angle, i) => (
        <group key={`wing-${i}`} rotation={[0, angle, 0]} position={[0, -0.035, 0]}>
          {/* boom, angled slightly up like the real flight config */}
          <group rotation={[0, 0, 0.18]}>
            <mesh position={[0.062, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.0018, 0.0018, 0.032, 6]} />
              <meshStandardMaterial color="#8f8f8d" roughness={0.5} metalness={0.6} />
            </mesh>
            {[0, 1, 2].map(j => (
              <mesh key={`seg-${j}`} position={[0.092 + j * 0.032, 0, 0]}>
                <boxGeometry args={[0.03, 0.002, 0.028]} />
                <meshStandardMaterial {...cells} map={solarCells()} />
              </mesh>
            ))}
            {/* rounded wing tip */}
            <mesh position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.014, 0.014, 0.002, 12, 1, false, -Math.PI / 2, Math.PI]} />
              <meshStandardMaterial {...cells} />
            </mesh>
          </group>
        </group>
      ))}
      {/* AJ10-190 engine — dark bell */}
      <mesh position={[0, -0.074, 0]}>
        <cylinderGeometry args={[0.007, 0.017, 0.022, 40]} />
        <meshStandardMaterial color="#3d3f42" roughness={0.35} metalness={0.85} emissive="#191a1c" emissiveIntensity={0.15} />
      </mesh>
      {/* Aux thruster pods — R-4D clusters around the aft */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((angle, i) => (
        <group key={`pod-${i}`} position={[Math.sin(angle) * 0.049, -0.058, Math.cos(angle) * 0.049]}>
          <mesh>
            <boxGeometry args={[0.007, 0.006, 0.007]} />
            <meshStandardMaterial color="#84878c" roughness={0.4} metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.005, 0]}>
            <coneGeometry args={[0.0025, 0.004, 8]} />
            <meshStandardMaterial color="#2e3033" roughness={0.4} metalness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Ka/S-band phased arrays on the CM shoulder */}
      {[0.6, -2.2].map((a, i) => (
        <mesh key={`ant-${i}`} position={[Math.sin(a) * 0.036, 0.068, Math.cos(a) * 0.036]} rotation={[0.4, a, 0, 'YXZ']}>
          <boxGeometry args={[0.011, 0.008, 0.0018]} />
          <meshStandardMaterial color="#26282c" roughness={0.3} metalness={0.7} emissive="#101114" emissiveIntensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Orion Spacecraft wrapper with click/select ────────────

const NOSE = new THREE.Vector3(0, 1, 0);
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

  useFrame(({ camera }) => {
    if (!craft.current || !attitude.current) return;
    const { r } = orionStateAt(trajectory, elapsed.current);
    craft.current.position.set(...orionScenePosition(r, moonPosition(dateAtHour(elapsed.current))));

    const distance = camera.position.distanceTo(craft.current.position);
    const shrink = THREE.MathUtils.lerp(1, 0.4, getScaleBlend());
    craft.current.scale.setScalar(Math.max(MIN_MODEL_SCALE, Math.min(1, distance / 2) * shrink) * (hovered ? 1.15 : 1));

    sunlit.current.value = sunlitFraction(r, frameState.sun);

    // Orion coasts with its tail to the Sun, which lights the solar wings
    attitude.current.quaternion.setFromUnitVectors(NOSE, awayFromSun.copy(frameState.sunDirection).negate());
  });

  useEffect(() => { if (attitude.current) followSunlight(attitude.current, sunlit.current); }, []);

  // Reset the cursor if we unmount mid-hover (e.g. simulation toggled off)
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  return (
    <group ref={craft}>
      <group
        ref={attitude}
        visible={cameraMode !== 'earth'}
        onClick={e => { e.stopPropagation(); onClick?.(); }}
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
        <OrionModel />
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
        <OrionLabel elapsed={elapsed} status={status} />
      )}
    </group>
  );
}

const LABEL_REFRESH_MS = 200;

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
      {/* At true distances, launch and splashdown are the same few pixels */}
      {!trueScale && <WaypointMarker point={trajectory[0]} label="DEPART" sublabel="KSC LC-39B" color="#00FF41" />}
      <WaypointMarker point={farthest} label="LUNAR FLYBY" sublabel={`${PERILUNE_KM.toLocaleString('en-US')} km`} color="#FFFFFF" />
      <WaypointMarker point={trajectory[trajectory.length - 1]} label="SPLASHDOWN" sublabel="Pacific Ocean" color="#00D4FF" />
    </>
  );
}
