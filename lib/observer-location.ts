/**
 * observer-location.ts
 *
 * Where the user is. Starts as an approximate IP-based location (no permission
 * popup), which the user can replace with device GPS, a city or coordinates for
 * the "My Sky" view. It can be null: callers must handle "location unknown"
 * instead of assuming a default city.
 *
 * A location the user chose stays on their device. Only the approximate
 * IP-based one is ever shared (lib/presence.ts).
 */

import { useSyncExternalStore } from 'react';
import { getCached, setCache } from './api-cache';

export interface ObserverLocation {
  lat: number;
  lon: number;
  city?: string;
}

const STORAGE_KEY = 'skyport_observer';
let chosen: ObserverLocation | null = null;
let approximate: ObserverLocation | null = null;
let isSearching = true; // until the approximate location is known, or known to be unavailable
const listeners = new Set<() => void>();

export function isValidLocation(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

function readSaved(): ObserverLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return saved && isValidLocation(saved.lat, saved.lon) ? saved : null;
  } catch {
    return null;
  }
}
chosen = readSaved();

/** The user's chosen location if they set one, else the approximate one. */
export function getObserver(): ObserverLocation | null {
  return chosen ?? approximate;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useObserver(): ObserverLocation | null {
  return useSyncExternalStore(subscribe, getObserver, () => null);
}

/** Only the approximate location: the one that alerts and presence may use. */
export function useApproximateLocation(): ObserverLocation | null {
  return useSyncExternalStore(subscribe, () => approximate, () => null);
}

/** Is it too early to say that the location is unknown? */
export function useIsLocating(): boolean {
  return useSyncExternalStore(subscribe, () => isSearching && !getObserver(), () => true);
}

export function chooseObserver(location: ObserverLocation): void {
  chosen = location;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // private browsing: kept for this visit only
  }
  listeners.forEach(listener => listener());
}

/** Ask the device for its position; rejects if the user declines. */
export function locateDevice(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        chooseObserver({ lat: coords.latitude, lon: coords.longitude });
        resolve();
      },
      reject,
      { maximumAge: 10 * 60 * 1000, timeout: 15000 },
    );
  });
}

// ─── Approximate, IP-based ───────────────────────────────────

const CACHE_KEY = 'ip_location';
const CACHE_MS = 24 * 3600 * 1000; // the free service allows few requests per visitor
const LOOKUP_TIMEOUT_MS = 8000;
let locationPromise: Promise<ObserverLocation | null> | null = null;

async function fetchApproximate(): Promise<ObserverLocation | null> {
  const cached = getCached<ObserverLocation>(CACHE_KEY);
  if (cached) return cached;
  try {
    const data = await (await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) })).json();
    if (typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
      console.log('[SKYPORT] IP geolocation returned no coordinates (rate-limited?)');
      return null;
    }
    const location: ObserverLocation = { lat: data.latitude, lon: data.longitude, city: data.city };
    setCache(CACHE_KEY, location, CACHE_MS);
    return location;
  } catch {
    console.log('[SKYPORT] IP geolocation failed');
    return null;
  }
}

/** What is known without asking anyone: the place that the user chose, or the approximate one of an earlier page. */
export const recallObserver = (): ObserverLocation | null => getObserver() ?? getCached<ObserverLocation>(CACHE_KEY);

export function getObserverLocation(): Promise<ObserverLocation | null> {
  locationPromise ??= fetchApproximate().then(location => {
    approximate = location;
    isSearching = false;
    listeners.forEach(listener => listener());
    return location;
  });
  return locationPromise;
}

/**
 * Is a satellite above the observer's horizon?
 * True when the great-circle angle between the observer and the
 * satellite's subpoint is smaller than the horizon angle acos(R/(R+alt)).
 */
export function isSatelliteInView(
  observerLat: number,
  observerLon: number,
  satLat: number,
  satLon: number,
  altitudeKm: number,
): boolean {
  if (altitudeKm <= 0) return false;
  const toRad = Math.PI / 180;
  const lat1 = observerLat * toRad;
  const lat2 = satLat * toRad;
  const dLon = (satLon - observerLon) * toRad;
  const cosAngle = Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const centralAngle = Math.acos(Math.min(1, Math.max(-1, cosAngle)));
  const horizonAngle = Math.acos(6371 / (6371 + altitudeKm));
  return centralAngle < horizonAngle;
}
