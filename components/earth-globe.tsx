'use client';

import dynamic from 'next/dynamic';
import type { EarthSceneProps } from './earth-scene';

// Three.js cannot be server-rendered
const EarthScene = dynamic(
  () => import('./worlds').then(mod => ({ default: mod.EarthScene })),
  { ssr: false },
);

export function EarthGlobe(props: EarthSceneProps) {
  return (
    <div className="w-full h-full">
      <EarthScene {...props} />
    </div>
  );
}
