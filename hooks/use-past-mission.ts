'use client';

/**
 * Missions that are over have no place in today's sky. Going to one also goes back
 * to a day on which its path is recorded, and leaving it brings today back.
 */

import { useEffect } from 'react';
import { getBody } from '@/lib/solar/bodies';
import { arrival, loadPastTracks, positionOf, terrestrialDays } from '@/lib/solar/ephemeris';
import { getSolarClock, getSolarTime, resetSolarToNow, seekSolar, setSolarPaused } from '@/lib/solar/solar-clock';
import { visitBody } from '@/lib/solar/solar-store';

/** Rejects when the recorded paths cannot be loaded. */
export async function seePastMission(id: string, day: string): Promise<void> {
  await loadPastTracks();
  seekSolar(Date.parse(`${day}T12:00:00Z`));
  setSolarPaused(true);
  visitBody(id);
}

/** On its own path, or at the world it orbits. */
function isShownNow(id: string): boolean {
  const days = terrestrialDays(new Date(getSolarTime()));
  return positionOf(id, days) !== null || arrival(id, days) !== null;
}

export function usePastMission(id: string): void {
  useEffect(() => {
    const day = getBody(id)?.seenOn;
    if (!day) return;
    let hasLeft = false;
    let shownAt: number | null = null;
    loadPastTracks()
      .then(async () => {
        if (hasLeft || isShownNow(id)) return; // a shared link may name another day
        await seePastMission(id, day);
        shownAt = getSolarTime();
      })
      .catch(err => console.warn('[SKYPORT] Past missions unavailable:', err)); // the panel offers to try again
    return () => {
      hasLeft = true;
      if (shownAt !== null && getSolarClock().paused && getSolarTime() === shownAt) resetSolarToNow();
    };
  }, [id]);
}
