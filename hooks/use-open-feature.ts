'use client';

/** What lies over the globe: the ride to space, the flight of Starship, the sky finder, or the picture of tonight's sky. */

import { useSyncExternalStore } from 'react';
import { openPoint } from '@/lib/point/point-store';
import { openRide } from '@/lib/ride/ride-store';
import type { Feature } from '@/lib/share-params';
import { openStarship } from '@/lib/starship/starship-store';
import { isTonightOpen, setTonightOpen, subscribeTonight } from '@/lib/tonight/tonight-store';
import { getWorld, subscribeWorld } from '@/lib/world-store';

export function getOpenFeature(): Feature | null {
  const world = getWorld();
  if (world === 'ride' || world === 'starship' || world === 'point') return world;
  return isTonightOpen() ? 'tonight' : null;
}

function subscribe(listener: () => void): () => void {
  const stops = [subscribeWorld(listener), subscribeTonight(listener)];
  return () => stops.forEach(stop => stop());
}

export const useOpenFeature = (): Feature | null => useSyncExternalStore(subscribe, getOpenFeature, () => null);

/** For someone who follows a link: the films and the sky finder ask them first. */
export function openFeature(feature: Feature): void {
  if (feature === 'ride') openRide(false);
  else if (feature === 'starship') openStarship(false);
  else if (feature === 'point') openPoint();
  else setTonightOpen(true);
}
