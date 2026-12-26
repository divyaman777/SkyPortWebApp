/** Where other worlds stand in the sky of a landing place. */

import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { positionOf, terrestrialDays } from '@/lib/solar/ephemeris';
import { axesOf, outwardAt } from '@/lib/solar/orientation';

/** Degrees: azimuth clockwise from north, altitude above the level horizon. */
export interface Bearing { azimuth: number; altitude: number; distanceKm: number }

const MOON_RADIUS_KM = 1737.4;
const DEGREES = 180 / Math.PI;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: Vec3): Vec3 => v.map(x => x / Math.hypot(...v)) as Vec3;

/** East, up and south at a place, on ecliptic axes. */
export function groundAxes(worldId: string, place: { lat: number; lon: number }, days: number): { east: Vec3; up: Vec3; south: Vec3 } {
  const world = getBody(worldId)!;
  const up = unit(outwardAt(world, place, days));
  const east = unit(cross(axesOf(world, days).north, up));
  return { east, up, south: cross(east, up) };
}

/** `radiusKm` of the world matters for its own moons and for Earth seen from the Moon. */
export function bearingOf(targetId: string, worldId: string, place: { lat: number; lon: number }, date: Date, radiusKm: number): Bearing {
  const days = terrestrialDays(date);
  const { east, up, south } = groundAxes(worldId, place, days);
  const [target, world] = [positionOf(targetId, days)!, positionOf(worldId, days)!];
  const towards = target.map((x, k) => x - world[k] - up[k] * radiusKm) as Vec3;
  const distanceKm = Math.hypot(...towards);
  return {
    azimuth: (Math.atan2(dot(towards, east), -dot(towards, south)) * DEGREES + 360) % 360,
    altitude: Math.asin(dot(towards, up) / distanceKm) * DEGREES,
    distanceKm,
  };
}

/** Earth above a place on the Moon, with the directions of its north pole and prime meridian as east, up and south. */
export function earthInSky(place: { lat: number; lon: number }, date: Date): Bearing & { north: Vec3; prime: Vec3 } {
  const days = terrestrialDays(date);
  const ground = groundAxes('moon', place, days);
  const local = (v: Vec3): Vec3 => [dot(v, ground.east), dot(v, ground.up), dot(v, ground.south)];
  const { north, prime } = axesOf(getBody('earth')!, days);
  return { ...bearingOf('earth', 'moon', place, date, MOON_RADIUS_KM), north: local(north), prime: local(prime) };
}
