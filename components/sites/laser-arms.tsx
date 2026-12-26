'use client';

/** Where the light runs in a gravitational-wave detector: two arms at right angles, drawn on the ground. */

import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { LoadedPlace, SiteDetails } from '@/lib/sites/site-data';
import { armEnd, onGround } from './stage';

const STEP_M = 50;
const ABOVE_GROUND_M = 5;
const COLOR = '#ff4d4d';
const WIDTH_PX = 2.5;

export function LaserArms({ place, site }: { place: LoadedPlace; site: SiteDetails }) {
  const arms = useMemo(() => {
    const { lengthM, azimuths } = site.arms!;
    const steps = Math.ceil(lengthM / STEP_M);
    return azimuths.map(azimuth => Array.from({ length: steps + 1 }, (_, k) => {
      const point = onGround(place, armEnd(site.at, azimuth, (lengthM * k) / steps));
      return point.setY(point.y + ABOVE_GROUND_M);
    }));
  }, [place, site]);
  return arms.map((points, k) => <Line key={k} points={points} color={COLOR} lineWidth={WIDTH_PX} toneMapped={false} />);
}
