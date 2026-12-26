/** What is known about each spacecraft, in space or on the ground of another world. Loaded when first needed. */

import { useEffect, useState } from 'react';

export interface CraftDetails {
  about: string;
  /** Spacecraft in space: how it is doing, in a sentence. */
  status?: string;
  isWorking: boolean | null;
  agency: string;
  massKg: number | null;
  sources: { name: string; url: string }[];

  // On the ground
  fullName?: string;
  what?: 'lander' | 'rover' | 'impact' | 'orbiter-crash' | 'rocket-stage' | 'probe' | 'aircraft' | 'balloon';
  country?: string;
  landed?: string | null;
  ended?: string | null;
  reached?: 'certain' | 'likely' | 'inferred';
  stillThere?: boolean | null;
  /** How far off the place may be. */
  positionMetres?: number | null;
  /** Rovers: where they landed, if that is known. */
  landedAt?: [number, number] | null;
  drivenKm?: number;
}

type AllDetails = Record<string, CraftDetails>;
let loading: Promise<AllDetails> | null = null;

function loadDetails(): Promise<AllDetails> {
  loading ??= fetch('/data/solar/craft-details.json')
    .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json() as Promise<AllDetails>; })
    .catch(err => {
      loading = null; // a later visit may try again
      throw err;
    });
  return loading;
}

/** Null while loading, and for anything that is not in the list. */
export function useCraftDetails(id: string): CraftDetails | null {
  const [found, setFound] = useState<{ id: string; details: CraftDetails | null } | null>(null);
  useEffect(() => {
    let isCancelled = false;
    loadDetails()
      .then(all => { if (!isCancelled) setFound({ id, details: all[id] ?? null }); })
      .catch(err => console.warn('[SKYPORT] Facts about spacecraft unavailable:', err));
    return () => { isCancelled = true; };
  }, [id]);
  return found?.id === id ? found.details : null;
}
