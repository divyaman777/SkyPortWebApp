/** What lies over the views on a phone, one at a time: the search, the list of everything, the clock. */

import { useSyncExternalStore } from 'react';

export type Overlay = 'search' | 'explore' | 'show' | 'events' | 'time' | 'places';

let overlay: Overlay | null = null;
const listeners = new Set<() => void>();

export const getOverlay = (): Overlay | null => overlay;
export function openOverlay(next: Overlay | null): void {
  if (next === overlay) return;
  overlay = next;
  listeners.forEach(listener => listener());
}
export const closeOverlay = (): void => openOverlay(null);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useOverlay = (): Overlay | null => useSyncExternalStore(subscribe, getOverlay, () => null);

// ─── "Look at this": sheets make way for the view ────────────

const makers = new Set<() => void>();

/** After a choice in a sheet that is answered in the view behind it. */
export const revealView = (): void => makers.forEach(makeWay => makeWay());
export function onRevealView(makeWay: () => void): () => void {
  makers.add(makeWay);
  return () => { makers.delete(makeWay); };
}
