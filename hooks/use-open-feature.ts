'use client';

/** What lies over the globe: the ride to space, or the picture of tonight's sky. */

import { useSyncExternalStore } from 'react';
import { openRide } from '@/lib/ride/ride-store';
import type { Feature } from '@/lib/share-params';
import { isTonightOpen, setTonightOpen, subscribeTonight } from '@/lib/tonight/tonight-store';
import { getWorld, subscribeWorld } from '@/lib/world-store';

export function getOpenFeature(): Feature | null {
  if (getWorld() === 'ride') return 'ride';
  return isTonightOpen() ? 'tonight' : null;
}

function subscribe(listener: () => void): () => void {
  const stops = [subscribeWorld(listener), subscribeTonight(listener)];
  return () => stops.forEach(stop => stop());
}

export const useOpenFeature = (): Feature | null => useSyncExternalStore(subscribe, getOpenFeature, () => null);

/** For someone who follows a link: the ride asks them first. */
export function openFeature(feature: Feature): void {
  if (feature === 'ride') openRide(false);
  else setTonightOpen(true);
}
