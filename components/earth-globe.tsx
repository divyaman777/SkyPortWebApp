'use client';

import dynamic from 'next/dynamic';
import type { EarthSceneProps } from './earth-scene';

// Three.js cannot be server-rendered
const EarthScene = dynamic(
  () => import('./earth-scene').then(mod => ({ default: mod.EarthScene })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-[#00FF41] font-mono text-sm">
          <span className="animate-pulse">Initializing 3D renderer...</span>
          <span className="cursor-blink ml-1">|</span>
        </div>
      </div>
    ),
  },
);

export function EarthGlobe(props: EarthSceneProps) {
  return (
    <div className="w-full h-full">
      <EarthScene {...props} />
    </div>
  );
}
