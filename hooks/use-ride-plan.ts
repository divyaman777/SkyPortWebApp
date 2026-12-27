'use client';

/** From "where are you?" to a departure at a time when the space station really comes past. */

import { useCallback, useEffect, useState } from 'react';
import type { City } from '@/lib/cities';
import { loadFirstOrbits } from '@/lib/first-orbits';
import { findHomeCity } from '@/lib/ride/home-city';
import { planRide, type RidePlan } from '@/lib/ride/plan';
import { computeSatellitePosition } from '@/lib/satellite-engine';

const ISS = 25544;
export const stationAt = (date: Date) => computeSatellitePosition(ISS, date);

export interface RidePreparation {
  city: City | null;
  plan: RidePlan | null;
  hasFailed: boolean;
  setCity: (city: City) => void;
  retry: () => void;
}

export function useRidePlan(): RidePreparation {
  const [city, setCity] = useState<City | null>(null);
  const [plan, setPlan] = useState<RidePlan | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (city) return;
    let isCurrent = true;
    findHomeCity().then(home => {
      if (!isCurrent) return;
      if (home) setCity(chosen => chosen ?? home);
      else setHasFailed(true);
    });
    return () => { isCurrent = false; };
  }, [attempt, city]);

  useEffect(() => {
    if (!city) return;
    let isCurrent = true;
    const makePlan = async () => {
      if (!stationAt(new Date())) await loadFirstOrbits();
      const made = planRide(city, new Date(), stationAt);
      if (!isCurrent) return;
      setPlan(made);
      setHasFailed(!made);
    };
    void makePlan();
    return () => { isCurrent = false; };
  }, [city, attempt]);

  const retry = useCallback(() => {
    setHasFailed(false);
    setAttempt(count => count + 1);
  }, []);
  return { city, plan: plan && city && plan.city.lat === city.lat && plan.city.lon === city.lon ? plan : null, hasFailed, setCity, retry };
}
