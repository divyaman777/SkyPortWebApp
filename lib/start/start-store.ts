/**
 * start-store.ts
 *
 * How far the site has opened: whether the start page is still up, what has
 * loaded behind it and what the visitor chose there. Shared by the start page,
 * the app and the 3D scene, which load one after the other.
 */

import { useSyncExternalStore } from 'react';
import { getView } from '@/lib/view-store';
import type { Arrival } from './arrival';

/** What a visitor can do on the start page. */
export type StartChoice = 'globe' | 'sky' | 'ride';

/** In the order in which they normally finish. */
export const LOADING_STEPS = ['picture', 'globe', 'satellites'] as const;
export type LoadingStep = (typeof LOADING_STEPS)[number];

export interface StartState {
  arrival: Arrival;
  /** The headline and the buttons are up, and the Earth stands beside them. */
  isWelcoming: boolean;
  /** Null until something is chosen, and without a start page. */
  choice: StartChoice | null;
  loaded: Record<LoadingStep, boolean>;
  /** Satellites on the globe; null until they have loaded. */
  satelliteCount: number | null;
  /** What a shared link leads to, once its name is known. */
  destination: string | null;
}

const BEFORE_LOADING: StartState = {
  arrival: 'first',
  isWelcoming: true, // so the headline is part of the page as it comes from the server
  choice: null,
  loaded: { picture: false, globe: false, satellites: false },
  satelliteCount: null,
  destination: null,
};

function stateOnArrival(): StartState {
  if (typeof document === 'undefined') return BEFORE_LOADING;
  const arrival = (document.documentElement.dataset.arrival as Arrival | undefined) ?? 'first';
  return { ...BEFORE_LOADING, arrival, isWelcoming: arrival === 'first' };
}

let state = stateOnArrival();
/** When the start page was left, on the clock of performance.now(). */
let leftAt = -Infinity;
const listeners = new Set<() => void>();

function update(patch: Partial<StartState>): void {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

export const getStart = (): StartState => state;

export function subscribeStart(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const useStart = (): StartState => useSyncExternalStore(subscribeStart, getStart, () => BEFORE_LOADING);

export function leaveStart(choice: StartChoice): void {
  if (!state.isWelcoming) return;
  leftAt = performance.now();
  update({ isWelcoming: false, choice });
}

export function reportLoaded(step: LoadingStep): void {
  if (!state.loaded[step]) update({ loaded: { ...state.loaded, [step]: true } });
}

export function reportSatellites(satelliteCount: number): void {
  update({ satelliteCount, loaded: { ...state.loaded, satellites: true } });
}

export const setDestination = (destination: string | null): void => update({ destination });

/** The start picture stands in for the globe until that has been drawn. */
export const isStartPictureUp = (): boolean => !state.loaded.globe;

// ─── From the start page to the globe view ───────────────────

const GLIDE_MS = 2400;

/** Gentle at both ends: no sudden start or stop. */
export const ease = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/**
 * 1 while the start page is up, then smoothly down to 0. It follows from the
 * time alone, so the picture and the globe agree wherever one takes over from
 * the other.
 */
export function getWelcomeShare(now = performance.now()): number {
  if (state.isWelcoming) return 1;
  const progress = (now - leftAt) / GLIDE_MS;
  return progress >= 1 || getView().reducedMotion ? 0 : 1 - ease(Math.max(0, progress));
}
