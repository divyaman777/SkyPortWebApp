/**
 * artemis-data.ts
 *
 * Artemis II mission facts and Orion's recorded trajectory. Positions are
 * real kilometres from JPL Horizons, so the replay runs in the same space as
 * the Moon and the satellites.
 */

import { j2000ToEci, length, moonPosition, type StateVector, type Vec3 } from './frames';
import { compressedRadius, EARTH_RADIUS_KM, getScaleBlend, MOON_RADIUS, UNITS_PER_KM } from './space-scale';

// ─── Mission Constants ──────────────────────────────────────

export const ARTEMIS_COLOR = '#448AFF'; // Blue — distinct from LEO/MEO/GEO orbit colors

/** Liftoff: April 1, 2026 22:35:12 UTC from KSC LC-39B */
export const MISSION_START = new Date('2026-04-01T22:35:12Z');

/** Horizons data ends just before splashdown, 2026-Apr-10 ~23:50 UTC. */
export const MISSION_DURATION_HOURS = 217.3;

/** Playback: 1 real second = 2 mission hours */
export const SIM_HOURS_PER_SECOND = 2;

/** Closest approach to the lunar surface, from the Horizons data. */
export const PERILUNE_KM = 6546;

/** Farthest from Earth's surface, as records are quoted (Horizons data, T+120.6 h). */
export const MAX_DISTANCE_KM = 406771;
export const APOLLO_13_RECORD_KM = 400171;

// ─── Mission Phases ─────────────────────────────────────────

export interface MissionPhase {
  id: string;
  name: string;
  shortName: string;
  startHour: number;
  endHour: number;
  description: string;
}

// Boundaries follow the Horizons trajectory: the engine burn shows as a jump
// in orbital energy between T+25.23 h and T+25.36 h.
export const MISSION_PHASES: MissionPhase[] = [
  {
    id: 'launch',
    name: 'Launch & Parking Orbit',
    shortName: 'LAUNCH',
    startHour: 0,
    endHour: 1.8,
    description: 'SLS lifts off from Kennedy Space Center LC-39B and the upper stage (ICPS) puts Orion into Earth orbit.',
  },
  {
    id: 'high-orbit',
    name: 'High Earth Orbit Checkout',
    shortName: 'HIGH ORBIT',
    startHour: 1.8,
    endHour: 25.2,
    description: 'ICPS boosts Orion into a long ellipse reaching about 70,000 km up. The crew spends a day testing life support and flying Orion by hand before committing to the Moon.',
  },
  {
    id: 'tli',
    name: 'Trans-Lunar Injection',
    shortName: 'TLI',
    startHour: 25.2,
    endHour: 25.4,
    description: "Skimming past Earth at 10.6 km/s, Orion's own main engine fires for about six minutes and sends the crew to the Moon.",
  },
  {
    id: 'outbound',
    name: 'Outbound Transit',
    shortName: 'OUTBOUND',
    startHour: 25.4,
    endHour: 115,
    description: 'Orion coasts toward the Moon on a free-return trajectory: with no further burns, lunar gravity would bring the crew home.',
  },
  {
    id: 'flyby',
    name: 'Lunar Flyby',
    shortName: 'FLYBY',
    startHour: 115,
    endHour: 126,
    description: `Orion swings behind the far side, ${PERILUNE_KM.toLocaleString('en-US')} km above the surface, and reaches ${MAX_DISTANCE_KM.toLocaleString('en-US')} km from Earth: farther than any humans before, beating Apollo 13's ${APOLLO_13_RECORD_KM.toLocaleString('en-US')} km.`,
  },
  {
    id: 'return',
    name: 'Return Transit',
    shortName: 'RETURN',
    startHour: 126,
    endHour: 215,
    description: "The Moon's gravity has turned Orion around. It falls back toward Earth, picking up speed all the way.",
  },
  {
    id: 'reentry',
    name: 'Earth Return & Splashdown',
    shortName: 'SPLASHDOWN',
    startHour: 215,
    endHour: MISSION_DURATION_HOURS,
    description: 'Orion hits the atmosphere at about 11 km/s, slows down behind its heat shield, opens its parachutes and splashes down in the Pacific Ocean.',
  },
];

export function getCurrentPhase(elapsedHours: number): MissionPhase {
  return MISSION_PHASES.find(phase => elapsedHours < phase.endHour) ?? MISSION_PHASES[MISSION_PHASES.length - 1];
}

// ─── Crew ───────────────────────────────────────────────────

export interface CrewMember {
  name: string;
  role: string;
  agency: string;
}

export const ARTEMIS_CREW: CrewMember[] = [
  { name: 'Reid Wiseman', role: 'Commander', agency: 'NASA' },
  { name: 'Victor Glover', role: 'Pilot', agency: 'NASA' },
  { name: 'Christina Koch', role: 'Mission Specialist 1', agency: 'NASA' },
  { name: 'Jeremy Hansen', role: 'Mission Specialist 2', agency: 'CSA' },
];

// ─── Trajectory ─────────────────────────────────────────────

export interface TrajectoryPoint {
  hour: number;
  /** Orion, km, in the app's inertial frame. */
  r: Vec3;
  v: Vec3; // km/s
  /** The Moon at the same moment, km. */
  moon: Vec3;
  /** Reconstructed, not from Horizons (the first ~3.4 h). */
  estimated: boolean;
}

export const dateAtHour = (hour: number): Date => new Date(MISSION_START.getTime() + hour * 3600000);
export const hourAtDate = (date: Date): number => (date.getTime() - MISSION_START.getTime()) / 3600000;

let trajectory: TrajectoryPoint[] | null = null;

export function getTrajectory(): TrajectoryPoint[] | null {
  return trajectory;
}

interface TrajectoryFile {
  frame: string;
  trajectory: { hour: number; p: Vec3; v: Vec3; est?: 1 }[];
}

/** Turn the baked J2000 file into the app's frame. */
export function parseTrajectory(file: TrajectoryFile): TrajectoryPoint[] {
  if (file.frame !== 'j2000-km') throw new Error(`Unknown trajectory frame: ${file.frame}`);
  return file.trajectory.map(({ hour, p, v, est }) => {
    const date = dateAtHour(hour);
    return { hour, r: j2000ToEci(p, date), v: j2000ToEci(v, date), moon: moonPosition(date), estimated: est === 1 };
  });
}

/** Loads the data baked by scripts/fetch-artemis-trajectory.mjs; null on failure. */
export async function loadTrajectory(): Promise<TrajectoryPoint[] | null> {
  if (trajectory) return trajectory;
  try {
    const res = await fetch('/artemis-live-trajectory.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    trajectory = parseTrajectory(await res.json());
  } catch (err) {
    console.warn('[SKYPORT] Artemis trajectory unavailable:', err);
  }
  return trajectory;
}

/** Index of the last trajectory point at or before `hour`. */
export function trajectoryIndex(points: TrajectoryPoint[], hour: number): number {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (points[middle].hour <= hour) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Orion's state between samples: a cubic that matches position and velocity. */
export function orionStateAt(points: TrajectoryPoint[], hour: number): StateVector {
  const i = Math.min(trajectoryIndex(points, hour), points.length - 2);
  const [a, b] = [points[i], points[i + 1]];
  const span = (b.hour - a.hour) * 3600;
  const t = Math.max(0, Math.min(1, (hour - a.hour) / (b.hour - a.hour)));
  // The estimated ascent has rough velocities, so join its points directly
  if (a.estimated) return { r: mix(a.r, b.r, t), v: mix(a.v, b.v, t) };

  const [t2, t3] = [t * t, t * t * t];
  const r = a.r.map((_, k) =>
    (2 * t3 - 3 * t2 + 1) * a.r[k] + (t3 - 2 * t2 + t) * span * a.v[k] +
    (3 * t2 - 2 * t3) * b.r[k] + (t3 - t2) * span * b.v[k]) as Vec3;
  return { r, v: mix(a.v, b.v, t) };
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => a.map((c, k) => c + (b[k] - c) * t) as Vec3;

/** Orion for the camera and the panel; null until the data has loaded. */
export function getOrionState(date: Date): StateVector | null {
  return trajectory && orionStateAt(trajectory, clampHour(hourAtDate(date)));
}

export const clampHour = (hour: number): number => Math.max(0, Math.min(hour, MISSION_DURATION_HOURS));

/** Distance from Earth's surface in km; 0 until the data has loaded. */
export function getDistanceFromEarth(elapsedHours: number): number {
  return trajectory ? Math.max(0, length(orionStateAt(trajectory, elapsedHours).r) - EARTH_RADIUS_KM) : 0;
}

/** Speed relative to Earth in km/s; 0 until the data has loaded. */
export function getVelocity(elapsedHours: number): number {
  return trajectory ? length(orionStateAt(trajectory, elapsedHours).v) : 0;
}

// ─── Placing Orion in the scene ─────────────────────────────

/**
 * The compressed scale squeezes the flyby so hard that Orion would pass
 * through the drawn Moon. This softly pushes it clear; the effect is ~0 away
 * from the Moon and off entirely at true scale.
 */
const FLYBY_CLEARANCE = MOON_RADIUS * 1.9;

export function orionScenePosition(r: Vec3, moon: Vec3): Vec3 {
  const blend = getScaleBlend();
  const compress = (p: Vec3): Vec3 => {
    const distance = Math.hypot(...p);
    return p.map(c => c * (compressedRadius(distance) / distance)) as Vec3;
  };
  const orion = compress(r);
  const moonScene = compress(moon);
  const offset = orion.map((c, k) => c - moonScene[k]);
  const gap = Math.max(1e-6, Math.hypot(...offset));
  const widened = Math.hypot(gap, FLYBY_CLEARANCE) / gap;

  const [x, y, z] = moonScene.map((c, k) => {
    const compressed = c + offset[k] * widened;
    return compressed + (r[k] * UNITS_PER_KM - compressed) * blend;
  });
  return [x, z, -y];
}

/** Format elapsed hours as T+Xd HH:MM:SS */
export function formatMET(elapsedHours: number): string {
  const totalSeconds = Math.max(0, elapsedHours * 3600);
  const pad = (n: number) => Math.floor(n).toString().padStart(2, '0');
  const days = Math.floor(totalSeconds / 86400);
  const clock = `${pad((totalSeconds % 86400) / 3600)}:${pad((totalSeconds % 3600) / 60)}:${pad(totalSeconds % 60)}`;
  return days > 0 ? `T+${days}d ${clock}` : `T+${clock}`;
}
