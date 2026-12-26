/**
 * view-store.ts
 *
 * How the user is looking at the scene: camera mode, Earth style, scale and
 * rendering quality. Kept outside React state because both the page's panels
 * and the 3D scene (a separate React root) read and change it.
 */

import { useSyncExternalStore } from 'react';
import { setTrueScale } from './space-scale';

export const CAMERA_MODES = [
  'globe', // the whole Earth
  'mission', // Earth and the Moon together, for the Artemis replay
  'orbit', // free camera around the selected object
  'ride', // chase camera behind it
  'earth', // looking at Earth from it
  'cupola', // through the ISS's window
  'sky', // standing at the observer's location, looking up
] as const;
export type CameraMode = (typeof CAMERA_MODES)[number];

export type EarthStyle = 'real' | 'holo';
export type Quality = 'high' | 'low';

export interface ViewState {
  cameraMode: CameraMode;
  earthStyle: EarthStyle;
  trueScale: boolean;
  showCatalog: boolean;
  /** Launch pads, telescopes and antennas on the globe. */
  showSites: boolean;
  /** Simulated meteors in the "My Sky" view. */
  showMeteors: boolean;
  qualityPreference: Quality | 'auto';
  /** The quality in use: the preference, or what 'auto' settled on. */
  quality: Quality;
  reducedMotion: boolean;
  /** Date of the cloud photo on the globe (YYYY-MM-DD), null while bundled. */
  liveCloudDate: string | null;
}

const STORAGE_KEY = 'skyport_view';
const PERSISTED = ['earthStyle', 'trueScale', 'showCatalog', 'showSites', 'showMeteors', 'qualityPreference'] as const;

const DEFAULTS: ViewState = {
  cameraMode: 'globe',
  earthStyle: 'real',
  trueScale: false,
  showCatalog: true,
  showSites: true,
  showMeteors: true,
  qualityPreference: 'auto',
  quality: 'high',
  reducedMotion: false,
  liveCloudDate: null,
};

function detectQuality(): Quality {
  const isPhone = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  return isPhone || navigator.hardwareConcurrency <= 4 ? 'low' : 'high';
}

function loadState(): ViewState {
  if (typeof window === 'undefined') return DEFAULTS;
  let saved: Partial<ViewState> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    // unreadable preferences: start from the defaults
  }
  const merged = { ...DEFAULTS, ...saved, cameraMode: DEFAULTS.cameraMode };
  return {
    ...merged,
    quality: merged.qualityPreference === 'auto' ? detectQuality() : merged.qualityPreference,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

let state = loadState();
const listeners = new Set<() => void>();

/** Views from outside, where the compressed distance scale is an option. */
export const isOverview = (mode: CameraMode): boolean => mode === 'globe' || mode === 'mission';

/** From a spacecraft or the ground, only true distances look right. */
const needsTrueScale = (view: ViewState) => view.trueScale || !isOverview(view.cameraMode);
setTrueScale(needsTrueScale(state), true);

export function getView(): ViewState {
  return state;
}

export function setView(patch: Partial<ViewState>): void {
  state = { ...state, ...patch };
  if (patch.qualityPreference) {
    state.quality = patch.qualityPreference === 'auto' ? detectQuality() : patch.qualityPreference;
  }
  setTrueScale(needsTrueScale(state), state.reducedMotion);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(PERSISTED.map(key => [key, state[key]]))));
  } catch {
    // private browsing: preferences last for this visit only
  }
  listeners.forEach(listener => listener());
}

export const setLiveCloudDate = (liveCloudDate: string): void => setView({ liveCloudDate });

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useView(): ViewState {
  return useSyncExternalStore(subscribe, getView, () => DEFAULTS);
}
