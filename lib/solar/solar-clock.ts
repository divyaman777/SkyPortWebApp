/**
 * solar-clock.ts
 *
 * Time in the solar system view. Separate from the Earth view's clock: planets
 * need days per second to be seen moving, satellites would blur.
 */

import { useSyncExternalStore } from 'react';

export const SOLAR_RATES = [
  { rate: 1, label: '1×', name: 'Real time' },
  { rate: 3600, label: '1h/s', name: 'One hour per second' },
  { rate: 86400, label: '1d/s', name: 'One day per second' },
  { rate: 7 * 86400, label: '1wk/s', name: 'One week per second' },
  { rate: 30 * 86400, label: '30d/s', name: 'Thirty days per second' },
] as const;

/** The years that the fitted moon orbits and recorded paths were checked for. */
export const EARLIEST = Date.UTC(1950, 0, 2);
export const LATEST = Date.UTC(2079, 11, 30);

export interface SolarClock {
  rate: number;
  paused: boolean;
  /** Showing this very moment. */
  live: boolean;
}

let anchorReal = Date.now();
let anchorSim = anchorReal;
let state: SolarClock = { rate: 1, paused: false, live: true };
const listeners = new Set<() => void>();

const clamp = (ms: number) => Math.min(LATEST, Math.max(EARLIEST, ms));

export function getSolarTime(): number {
  if (state.live) return Date.now();
  if (state.paused) return anchorSim;
  return clamp(anchorSim + (Date.now() - anchorReal) * state.rate);
}

function change(patch: Partial<SolarClock>, sim = getSolarTime()): void {
  anchorSim = clamp(sim);
  anchorReal = Date.now();
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

/** Real time from a moment that is not now is no longer "live". */
export const setSolarRate = (rate: number): void => change({ rate, paused: false, live: state.live && rate === 1 });
export const setSolarPaused = (paused: boolean): void => change({ paused, live: false });
export const seekSolar = (ms: number): void => change({ live: false }, ms);
export const resetSolarToNow = (): void => change({ rate: 1, paused: false, live: true }, Date.now());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const getState = () => state;
export const useSolarClock = (): SolarClock => useSyncExternalStore(subscribe, getState, getState);
export const getSolarClock = getState;
