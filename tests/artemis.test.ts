import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  APOLLO_13_RECORD_KM, getCurrentPhase, MAX_DISTANCE_KM, MISSION_DURATION_HOURS, MISSION_PHASES, orionScenePosition,
  orionStateAt, parseTrajectory, PERILUNE_KM,
} from '@/lib/artemis-data';
import { eciToSceneAxes, length, type Vec3 } from '@/lib/frames';
import { compressedRadius, EARTH_RADIUS_KM, MOON_RADIUS } from '@/lib/space-scale';

const MOON_RADIUS_KM = 1737.4;
const points = parseTrajectory(
  JSON.parse(readFileSync(new URL('../public/artemis-live-trajectory.json', import.meta.url), 'utf8')),
);
const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('Artemis II trajectory', () => {
  it('matches the quoted distance record and closest approach', () => {
    const farthest = Math.max(...points.map(({ r }) => length(r))) - EARTH_RADIUS_KM;
    const closest = Math.min(...points.map(({ r, moon }) => gap(r, moon))) - MOON_RADIUS_KM;
    expect(Math.abs(farthest - MAX_DISTANCE_KM)).toBeLessThan(10);
    expect(Math.abs(closest - PERILUNE_KM)).toBeLessThan(60);
    expect(MAX_DISTANCE_KM).toBeGreaterThan(APOLLO_13_RECORD_KM);
  });

  it('moves smoothly between samples', () => {
    const recorded = points.findIndex(point => !point.estimated);
    for (let hour = points[recorded].hour; hour < MISSION_DURATION_HOURS - 0.2; hour += 0.13) {
      const step = 10 / 3600;
      const [a, b] = [orionStateAt(points, hour), orionStateAt(points, hour + step)];
      // JPL's own data has a ~0.2 km/s seam at T+88.4 h, where two solutions join
      expect(Math.abs(gap(a.r, b.r) / 10 - length(a.v))).toBeLessThan(0.25);
    }
  });

  it('never draws Orion inside the Earth or the Moon', () => {
    for (const { r, moon } of points.slice(1)) {
      const orion = orionScenePosition(r, moon);
      const k = compressedRadius(length(moon)) / length(moon);
      const moonScene = eciToSceneAxes(moon.map(c => c * k) as Vec3);
      expect(gap(orion, moonScene as Vec3)).toBeGreaterThan(MOON_RADIUS);
    }
  });
});

describe('Artemis II phases', () => {
  it('cover the whole mission without gaps', () => {
    expect(MISSION_PHASES[0].startHour).toBe(0);
    MISSION_PHASES.slice(1).forEach((phase, i) => expect(phase.startHour).toBe(MISSION_PHASES[i].endHour));
    expect(MISSION_PHASES.at(-1)!.endHour).toBe(MISSION_DURATION_HOURS);
  });

  it('put the engine burn where the orbit gains its energy', () => {
    const energy = (hour: number) => {
      const { r, v } = orionStateAt(points, hour);
      return length(v) ** 2 / 2 - 398600.44 / length(r);
    };
    const tli = MISSION_PHASES.find(phase => phase.id === 'tli')!;
    expect(energy(tli.endHour) - energy(tli.startHour)).toBeGreaterThan(3);
    expect(Math.abs(energy(tli.startHour) - energy(tli.startHour - 1))).toBeLessThan(0.5);
    expect(getCurrentPhase(tli.startHour + 0.1).id).toBe('tli');
    expect(getCurrentPhase(9999).id).toBe('reentry');
  });
});
