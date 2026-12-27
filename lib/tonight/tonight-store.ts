/** Whether the picture of tonight's sky is open. It lies over the globe or over My Sky. */

import { useSyncExternalStore } from 'react';

let isOpen = false;
const listeners = new Set<() => void>();

export const isTonightOpen = (): boolean => isOpen;
export function setTonightOpen(next: boolean): void {
  if (next === isOpen) return;
  isOpen = next;
  listeners.forEach(listener => listener());
}
export function subscribeTonight(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useTonightOpen = (): boolean => useSyncExternalStore(subscribeTonight, isTonightOpen, () => false);
