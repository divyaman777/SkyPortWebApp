/** What is open in the view of the space sites. Outside React state because the 3D scene reads it every frame. */

import { useSyncExternalStore } from 'react';

export interface SiteViewState {
  siteId: string;
  /** Name of the piece of hardware in the middle of the view; null = the whole site. */
  focus: string | null;
  isPanelOpen: boolean;
  /** Rises when the camera should fly to the focus (again). */
  flight: number;
  /** The rocket shown on the pad; undefined = the pad's own choice, null = none. */
  rocketId: string | null | undefined;
  /** The light of this very moment, even if that is night. */
  isLightNow: boolean;
  showLabels: boolean;
}

const DEFAULTS: SiteViewState = {
  siteId: 'ksc-lc-39b', focus: null, isPanelOpen: true, flight: 0, rocketId: undefined, isLightNow: false, showLabels: true,
};

let state = DEFAULTS;
const listeners = new Set<() => void>();

export const getSiteView = (): SiteViewState => state;
export function setSiteView(patch: Partial<SiteViewState>): void {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

/** Go to a site and open its panel. */
export const visitSite = (siteId: string): void =>
  setSiteView({ siteId, focus: null, isPanelOpen: true, flight: state.flight + 1, rocketId: undefined });
export const lookAt = (focus: string | null): void => setSiteView({ focus, flight: state.flight + 1 });

export function subscribeSiteView(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useSiteView = (): SiteViewState => useSyncExternalStore(subscribeSiteView, getSiteView, () => DEFAULTS);
