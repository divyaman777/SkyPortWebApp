/** Nebulae, star clusters and galaxies: photos at their true place and size in the sky. */

import type { Vec3 } from '@/lib/frames';
import objects from './deep-sky.json';

export type DeepSkyKind = 'nebula' | 'planetary' | 'remnant' | 'cluster' | 'galaxy';

/** Written by scripts/build-deep-sky.mjs. */
export interface DeepSkyObject {
  id: string;
  name: string;
  /** Its catalogue number or other name. */
  catalogue: string;
  kind: DeepSkyKind;
  constellation: string;
  /** Light-years. */
  distance: number;
  /** Where the distance is from. */
  facts: string;
  about: string;
  /** The photo's own page. */
  page: string;
  credit: string;
  /** What the photo's colours are. */
  note: string;
  /** Centre of the photo, J2000 degrees. */
  ra: number;
  dec: number;
  /** Of the photo, arcminutes. */
  width: number;
  height: number;
  /** Direction of north, degrees left of the photo's top. */
  north: number;
}

export const DEEP_SKY = objects as DeepSkyObject[];

export const DEEP_SKY_KINDS: Record<DeepSkyKind, { name: string; color: string }> = {
  nebula: { name: 'Nebula', color: '#ff9db8' },
  planetary: { name: 'Planetary nebula', color: '#8fe3d0' },
  remnant: { name: 'Supernova remnant', color: '#c7a8ff' },
  cluster: { name: 'Star cluster', color: '#ffe9a8' },
  galaxy: { name: 'Galaxy', color: '#a9c4ff' },
};

const BY_ID = new Map(DEEP_SKY.map(object => [object.id, object]));
export const getDeepSkyObject = (id: string): DeepSkyObject | undefined => BY_ID.get(id);

const RADIANS = Math.PI / 180;

/** The photo's place as unit vectors: towards its centre, to its right and to its top (J2000 equator axes). */
export function photoAxes({ ra, dec, north }: Pick<DeepSkyObject, 'ra' | 'dec' | 'north'>): { towards: Vec3; right: Vec3; up: Vec3 } {
  const [a, d, turn] = [ra * RADIANS, dec * RADIANS, north * RADIANS];
  const towards: Vec3 = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const northward: Vec3 = [-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)];
  const eastward: Vec3 = [-Math.sin(a), Math.cos(a), 0];
  const blend = (n: number, e: number) => northward.map((x, k) => n * x + e * eastward[k]) as Vec3;
  // Seen from inside the sky, east is to the left of north
  return { towards, right: blend(-Math.sin(turn), -Math.cos(turn)), up: blend(Math.cos(turn), -Math.sin(turn)) };
}

/** Half the photo's width and height on a plane at distance 1. */
export const photoHalfSize = ({ width, height }: Pick<DeepSkyObject, 'width' | 'height'>): [number, number] =>
  [Math.tan((width / 120) * RADIANS), Math.tan((height / 120) * RADIANS)];
