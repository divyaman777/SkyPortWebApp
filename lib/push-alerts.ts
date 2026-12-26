/**
 * push-alerts.ts
 *
 * "ISS overhead in 10 minutes" browser notifications.
 * Frontend half of the SkyPortService backend: registers the service worker,
 * subscribes via the Push API (VAPID), and hands the subscription + the
 * user's approximate location to the AWS Lambda subscription endpoint.
 */

import { useSyncExternalStore } from 'react';
import { trackPassAlerts } from './analytics';
import { getObserverLocation } from './observer-location';

// From SkyportServiceStack outputs (SkyPortCDK)
const SUBSCRIBE_URL = 'https://j5wvsg6iwlsdd6w6ynqwntwsle0zcyvx.lambda-url.ap-south-1.on.aws/';
const VAPID_PUBLIC_KEY = 'BNx7MB-8DPCtGCfHx1_9wOc8yD2PqRgnIPZFV5P5lb-Y9z5JVUDW9jGPwVX0tkuxJFSwwEA3cP4tiyxRafZLV0g';

const ENABLED_KEY = 'skyport_pass_alerts';

export type PushSupport =
  | 'supported'
  | 'needs-home-screen' // iPhones and iPads allow it only for sites added to the Home Screen
  | 'unsupported';

function isIos(): boolean {
  const isIpadPosingAsMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || isIpadPosingAsMac;
}

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'supported';
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches;
  return isIos() && !isInstalled ? 'needs-home-screen' : 'unsupported';
}

function alertsEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === '1' && Notification.permission === 'granted';
  } catch {
    return false;
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

/**
 * Full enable flow: permission → service worker → push subscription → backend.
 * Returns an error message on failure, null on success.
 */
async function enablePassAlerts(): Promise<string | null> {
  if (pushSupport() !== 'supported') return 'Notifications are not supported in this browser';

  // First, while the tap still counts: Safari ignores requests made later
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return "Notifications are blocked for this site. Allow them in your browser's settings, then try again.";
  if (permission !== 'granted') return 'Alerts need your permission to show notifications.';

  const location = await getObserverLocation();
  if (!location) return 'Your approximate location could not be found, so there is nowhere to predict passes for. An ad blocker may be stopping it.';

  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });

    const json = subscription.toJSON();
    const res = await fetch(SUBSCRIBE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        lat: location.lat,
        lon: location.lon,
        leadMinutes: 10,
      }),
    });
    if (!res.ok) throw new Error(`Backend HTTP ${res.status}`);

    localStorage.setItem(ENABLED_KEY, '1');
    console.log('[SKYPORT] Pass alerts enabled');
    return null;
  } catch (err) {
    console.warn('[SKYPORT] Pass alert subscribe failed:', err);
    return 'Alerts could not be turned on. Please try again.';
  }
}

async function disablePassAlerts(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const subscription = await reg?.pushManager.getSubscription();
    if (subscription) {
      await fetch(SUBSCRIBE_URL, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      }).catch(() => {});
      await subscription.unsubscribe();
    }
  } catch (err) {
    console.warn('[SKYPORT] Pass alert unsubscribe issue:', err);
  }
  try { localStorage.removeItem(ENABLED_KEY); } catch {}
  console.log('[SKYPORT] Pass alerts disabled');
}

// ─── Shared state: the offer appears in several places ───────

export interface PassAlertState {
  isOn: boolean;
  isBusy: boolean;
  /** Why the last attempt failed. */
  error: string | null;
}

const OFF: PassAlertState = { isOn: false, isBusy: false, error: null };
let state: PassAlertState = typeof window === 'undefined' ? OFF : { ...OFF, isOn: pushSupport() === 'supported' && alertsEnabled() };
const listeners = new Set<() => void>();

function publish(patch: Partial<PassAlertState>): void {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

/** Turns the alerts on or off; returns what went wrong, or null. */
export async function togglePassAlerts(): Promise<string | null> {
  if (state.isBusy) return null;
  const wasOn = state.isOn;
  publish({ isBusy: true, error: null });
  let error: string | null = null;
  if (wasOn) await disablePassAlerts();
  else error = await enablePassAlerts();
  publish({ isBusy: false, isOn: !wasOn && error === null, error });
  if (!error) trackPassAlerts(!wasOn);
  return error;
}

export function usePassAlerts(): PassAlertState {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    () => state,
    () => OFF,
  );
}
