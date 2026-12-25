import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getClockSnapshot, getFrameDate, getSimDate, latchFrameDate, MAX_OFFSET_MS,
  resetClockToNow, seekClock, setClockPaused, setClockRate, setSimTimeOverride,
} from '@/lib/sim-clock';
import {
  advanceScale, compressedRadius, EARTH_RADIUS_KM, GEO_ALT_KM, getScaleBlend, MOON_RADIUS, sceneRadius, setTrueScale,
} from '@/lib/space-scale';

const START = Date.UTC(2026, 11, 25, 12);

describe('simulation clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    resetClockToNow();
  });
  afterEach(() => {
    setSimTimeOverride(null);
    vi.useRealTimers();
  });

  it('is exactly the real time by default', () => {
    vi.advanceTimersByTime(10 * 60000);
    expect(getSimDate().getTime()).toBe(Date.now());
    expect(getClockSnapshot().live).toBe(true);
  });

  it('changes speed without jumping, then returns to now', () => {
    vi.advanceTimersByTime(5000);
    setClockRate(100);
    expect(getSimDate().getTime()).toBe(START + 5000);
    vi.advanceTimersByTime(1000);
    expect(getSimDate().getTime()).toBe(START + 5000 + 100000);
    setClockRate(1);
    vi.advanceTimersByTime(1000);
    expect(getSimDate().getTime()).toBe(START + 5000 + 101000);
    expect(getClockSnapshot().live).toBe(false);
    resetClockToNow();
    expect(getSimDate().getTime()).toBe(Date.now());
    expect(getClockSnapshot().live).toBe(true);
  });

  it('holds still while paused and resumes from the same moment', () => {
    setClockRate(10);
    setClockPaused(true);
    vi.advanceTimersByTime(60000);
    expect(getSimDate().getTime()).toBe(START);
    setClockPaused(false);
    vi.advanceTimersByTime(1000);
    expect(getSimDate().getTime()).toBe(START + 10000);
  });

  it('never leaves the range where orbit data is meaningful', () => {
    seekClock(new Date(START + 100 * MAX_OFFSET_MS));
    expect(getSimDate().getTime()).toBe(START + MAX_OFFSET_MS);
    resetClockToNow();
    setClockRate(1000);
    vi.advanceTimersByTime(MAX_OFFSET_MS / 100);
    latchFrameDate();
    expect(getSimDate().getTime()).toBeLessThanOrEqual(Date.now() + MAX_OFFSET_MS);
    expect(getClockSnapshot().paused).toBe(true);
  });

  it('gives every reader in a frame the same instant', () => {
    setClockRate(1000);
    const latched = latchFrameDate();
    vi.advanceTimersByTime(5);
    expect(getFrameDate()).toBe(latched);
  });

  it('lets a mission replay take over and hand back', () => {
    const mission = new Date('2026-04-02T00:00:00Z');
    setSimTimeOverride(mission);
    expect(getSimDate()).toBe(mission);
    expect(getClockSnapshot()).toMatchObject({ replaying: true, live: false });
    setSimTimeOverride(null);
    expect(getSimDate().getTime()).toBe(Date.now());
  });
});

describe('distance scale', () => {
  it('keeps the original compressed layout', () => {
    expect(compressedRadius(EARTH_RADIUS_KM + 160)).toBeCloseTo(2.3);
    expect(compressedRadius(EARTH_RADIUS_KM + 2000)).toBeCloseTo(3.5);
    expect(compressedRadius(EARTH_RADIUS_KM + GEO_ALT_KM)).toBeCloseTo(4.5);
    expect(compressedRadius(384400)).toBeCloseTo(20);
    expect(compressedRadius(1700000)).toBe(26);
  });

  it('uses real proportions in true scale', () => {
    expect(sceneRadius(EARTH_RADIUS_KM, 1)).toBeCloseTo(2);
    expect(sceneRadius(384400, 1) / MOON_RADIUS).toBeCloseTo(384400 / 1737.4);
  });

  it('animates between the two', () => {
    setTrueScale(true);
    advanceScale(0.8);
    expect(getScaleBlend()).toBeCloseTo(0.5);
    advanceScale(10);
    expect(getScaleBlend()).toBe(1);
    setTrueScale(false, true);
    expect(getScaleBlend()).toBe(0);
  });
});
