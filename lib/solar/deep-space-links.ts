/** Which deep-space craft NASA's big antennas are talking to right now. */

import { useSyncExternalStore } from 'react';
import { fetchDsnStatus, type DsnLink } from '@/lib/dsn';

/** Codes in the DSN feed (https://eyes.nasa.gov/dsn/config.xml) → bodies in this view. */
const CRAFT_BY_CODE: Record<string, string> = {
  VGR1: 'voyager-1', VGR2: 'voyager-2', NHPC: 'new-horizons', JNO: 'juno', SPP: 'parker', EURC: 'europa-clipper',
  PSYC: 'psyche', LUCY: 'lucy', ORX: 'osiris-apex', HYB2: 'hayabusa2', BEPI: 'bepicolombo',
};
const REFRESH_MS = 60000;

let links: ReadonlyMap<string, DsnLink> = new Map();
const NONE: ReadonlyMap<string, DsnLink> = new Map();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

async function refresh(): Promise<void> {
  const active = await fetchDsnStatus();
  links = new Map(active.flatMap(link => {
    const id = CRAFT_BY_CODE[link.spacecraftCode];
    return id ? [[id, link] as const] : [];
  }));
  listeners.forEach(listener => listener());
}

/** Asks for the feed only while something shows it. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!timer) {
    refresh();
    timer = setInterval(refresh, REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export const useDeepSpaceLinks = (): ReadonlyMap<string, DsnLink> => useSyncExternalStore(subscribe, () => links, () => NONE);
