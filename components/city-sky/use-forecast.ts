/** Keeps the page of a city true: worked out anew when it opens, and whenever a pass is over. */

import { useEffect, useState } from 'react';
import type { NamedStar, Place } from '@/lib/tonight/evening';
import { loadClouds, type CloudHours } from '@/lib/city-sky/clouds';
import { loadFreshOrbits } from '@/lib/city-sky/fresh-orbits';
import type { CityForecast, OrbitLines } from '@/lib/city-sky/shapes';

const TICK_MS = 15_000;
const VALID_MS = 3 * 3_600_000; // planets move on, and the ten days with them
const FRESH_DAYS = 2; // after that, newer orbits are worth asking for
const OLD_DAYS = 6;

export interface LiveForecast {
  forecast: CityForecast;
  /** Null until the page runs in a browser: the server cannot know when it will be read. */
  now: Date | null;
  /** Set if the orbits are so old that the times may be wrong. */
  oldOrbitDays: number | null;
}

export function useForecast(place: Place, orbits: OrbitLines, stars: NamedStar[], built: CityForecast): LiveForecast {
  const [live, setLive] = useState<LiveForecast>({ forecast: built, now: null, oldOrbitDays: null });

  useEffect(() => {
    let isOpen = true;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function begin() {
      const { forecast, orbitAge } = await import('@/lib/city-sky/forecast');
      let newest = orbits;
      let current: CityForecast;
      const workOut = () => {
        const now = new Date();
        const age = orbitAge(newest, now);
        current = forecast(place, newest, stars, now);
        setLive({ forecast: current, now, oldOrbitDays: age > OLD_DAYS ? Math.round(age) : null });
      };
      const tick = () => {
        const isAnyOver = current.passes.some(({ last }) => last.at.getTime() < Date.now());
        if (isAnyOver || Date.now() - current.from.getTime() > VALID_MS) workOut();
        else setLive(before => ({ ...before, now: new Date() }));
      };
      if (!isOpen) return;
      workOut();
      timer = setInterval(tick, TICK_MS);

      const fresh = orbitAge(orbits, new Date()) > FRESH_DAYS ? await loadFreshOrbits() : null;
      if (!fresh || !isOpen) return;
      newest = fresh;
      workOut();
    }

    begin().catch(() => setLive(before => ({ ...before, now: new Date() }))); // what the server worked out still stands
    return () => {
      isOpen = false;
      clearInterval(timer);
    };
  }, [place, orbits, stars]);

  return live;
}

/** Null until they are known, and if nobody answers. */
export function useClouds(place: Place): CloudHours | null {
  const [clouds, setClouds] = useState<CloudHours | null>(null);
  useEffect(() => {
    let isOpen = true;
    loadClouds(place).then(hours => isOpen && setClouds(hours)).catch(() => {}); // the page is complete without them
    return () => { isOpen = false; };
  }, [place]);
  return clouds;
}
