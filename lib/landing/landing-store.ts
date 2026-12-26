/** What is open in the view of a landing place. Outside React state because the 3D scene reads it every frame. */

import { useSyncExternalStore } from 'react';
import { getLandingPlace } from './places';

export interface LandingViewState {
  placeId: string;
  /** The craft in the middle of the view and in the panel. */
  craftId: string;
  isPanelOpen: boolean;
  /** Rises when the camera should fly to the craft (again). */
  flight: number;
  showLabels: boolean;
  /** Everything as it stood on the day of the landing, not as it was left. */
  isLandingDay: boolean;
}

const DEFAULTS: LandingViewState = { placeId: 'apollo-11', craftId: 'apollo-11-lm', isPanelOpen: true, flight: 0, showLabels: true, isLandingDay: false };

let state = DEFAULTS;
const listeners = new Set<() => void>();

export const getLandingView = (): LandingViewState => state;
export function setLandingView(patch: Partial<LandingViewState>): void {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

/** Go to a landing place, to its main craft unless another one is named. */
export function visitLanding(placeId: string, craftId = getLandingPlace(placeId)!.craft[0]): void {
  setLandingView({ placeId, craftId, isPanelOpen: true, flight: state.flight + 1 });
}

export function subscribeLandingView(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useLandingView = (): LandingViewState => useSyncExternalStore(subscribeLandingView, getLandingView, () => DEFAULTS);
