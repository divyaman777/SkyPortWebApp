/**
 * world-store.ts
 *
 * Which of the app's places is open: Earth and its satellites, the solar system,
 * a site on the ground, a landing place on another world, the ride through all of them, the flight of a rocket,
 * or the sky as the visitor's phone points at it. The Earth scene pauses while another is open.
 */

import { useSyncExternalStore } from 'react';

export type World = 'earth' | 'solar' | 'site' | 'landing' | 'ride' | 'starship' | 'point';

let world: World = 'earth';
const listeners = new Set<() => void>();

export const getWorld = (): World => world;
export function openWorld(next: World): void {
  if (next === world) return;
  world = next;
  listeners.forEach(listener => listener());
}
export function subscribeWorld(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useWorld = (): World => useSyncExternalStore(subscribeWorld, getWorld, () => 'earth');
