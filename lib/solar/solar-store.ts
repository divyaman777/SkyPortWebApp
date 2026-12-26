/**
 * solar-store.ts
 *
 * What is open and chosen in the solar system view. Outside React state, like
 * view-store, because the 3D scene reads it on every frame.
 */

import { useSyncExternalStore } from 'react';

export type DeepSkyFrom = 'earth' | 'nearby';

export interface SolarViewState {
  /** The body the camera circles. */
  focusId: string;
  /** The body whose panel is open. */
  selectedId: string | null;
  /** The nebula, cluster or galaxy the telescope is turned to. */
  deepSkyId: string | null;
  /** Seen from Earth, or from close by, where that is worked out. */
  deepSkyFrom: DeepSkyFrom;
  /** Rises when the same body should be flown to again. */
  flight: number;
  showOrbits: boolean;
  showLabels: boolean;
  showAsteroids: boolean;
  showSpacecraft: boolean;
  showDeepSky: boolean;
  /** Radar and infrared views below the clouds of Venus and Titan. */
  underClouds: boolean;
}

const DEFAULTS: SolarViewState = {
  focusId: 'sun', selectedId: null, deepSkyId: null, deepSkyFrom: 'nearby', flight: 0,
  showOrbits: true, showLabels: true, showAsteroids: true, showSpacecraft: true, showDeepSky: true, underClouds: false,
};

let state = DEFAULTS;
const listeners = new Set<() => void>();

export const getSolarView = (): SolarViewState => state;

export function setSolarView(patch: Partial<SolarViewState>): void {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

/** Fly to a body and open its panel. */
export const visitBody = (id: string): void =>
  setSolarView({ focusId: id, selectedId: id, deepSkyId: null, flight: state.flight + 1, underClouds: false });

/** Turn the telescope to a nebula, cluster or galaxy; closing it brings the last world back into view. */
export const viewDeepSky = (id: string): void => setSolarView({ deepSkyId: id, deepSkyFrom: 'nearby', selectedId: null });

export function subscribeSolarView(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useSolarView = (): SolarViewState => useSyncExternalStore(subscribeSolarView, getSolarView, () => DEFAULTS);
