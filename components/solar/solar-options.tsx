import type { SolarViewState } from '@/lib/solar/solar-store';

type Option = Extract<keyof SolarViewState, 'showOrbits' | 'showLabels' | 'showAsteroids' | 'showSpacecraft' | 'showDeepSky'>;

export const SOLAR_OPTIONS: { key: Option; label: string }[] = [
  { key: 'showOrbits', label: 'Orbits' },
  { key: 'showLabels', label: 'Names' },
  { key: 'showAsteroids', label: 'Asteroids and comets' },
  { key: 'showSpacecraft', label: 'Spacecraft' },
  { key: 'showDeepSky', label: 'Nebulae and galaxies' },
];

export function SolarScaleNote() {
  return 'Sizes and distances are true to scale, and every dot in the asteroid belt is a real asteroid on its own orbit. Brightness is evened out, so that distant worlds stay visible. Nebulae and galaxies are long-exposure photos at their true place and size in the sky; the eye would see them far fainter.';
}
