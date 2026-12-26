/**
 * orientation.ts
 *
 * How a world is turned at a given time. The Sun, the planets, Pluto and our Moon
 * follow the IAU's models, with all of their slow wobbles: the Moon rocks by up to
 * 8° as seen from Earth. Other moons always show their planet the same face and
 * are simply turned towards it; the rest spin by the constants in facts.json.
 */

import * as Astronomy from 'astronomy-engine';
import type { Vec3 } from '@/lib/frames';
import { getBody, type SolarBody } from './bodies';
import { equatorToEcliptic, offsetFromHost, positionOf } from './ephemeris';

const RAD = Math.PI / 180;
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; };

export interface Axes {
  north: Vec3;
  /** Towards longitude 0 on the equator. */
  prime: Vec3;
}

const ECLIPTIC_NORTH: Vec3 = [0, 0, 1];

// One frame asks for the same world once per place on it
const axes = new Map<string, Axes>();
let computedFor = NaN;

/** Unit vectors on ecliptic J2000 axes. Worlds with an unknown axis stand upright and still. */
export function axesOf(body: SolarBody, days: number): Axes {
  if (days !== computedFor) {
    axes.clear();
    computedFor = days;
  }
  const known = axes.get(body.id);
  if (known) return known;
  const computed = computeAxes(body, days);
  axes.set(body.id, computed);
  return computed;
}

/** `spin`: the angle from where the equator crosses Earth's equator, going north, to longitude 0. All in radians. */
function axesFrom(ra: number, dec: number, spin: number): Axes {
  const north = equatorToEcliptic([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)]);
  const node = equatorToEcliptic([-Math.sin(ra), Math.cos(ra), 0]);
  const ahead = cross(north, node);
  return { north, prime: node.map((x, k) => x * Math.cos(spin) + ahead[k] * Math.sin(spin)) as Vec3 };
}

const MODELLED: Record<string, Astronomy.Body> = {
  sun: Astronomy.Body.Sun, mercury: Astronomy.Body.Mercury, venus: Astronomy.Body.Venus, earth: Astronomy.Body.Earth, moon: Astronomy.Body.Moon,
  mars: Astronomy.Body.Mars, jupiter: Astronomy.Body.Jupiter, saturn: Astronomy.Body.Saturn, uranus: Astronomy.Body.Uranus,
  neptune: Astronomy.Body.Neptune, pluto: Astronomy.Body.Pluto,
};

function modelledAxes(body: Astronomy.Body, days: number): Axes {
  const { ra, dec, spin } = Astronomy.RotationAxis(body, Astronomy.AstroTime.FromTerrestrialTime(days));
  return axesFrom(ra * 15 * RAD, dec * RAD, (spin % 360) * RAD);
}

function computeAxes(body: SolarBody, days: number): Axes {
  if (body.id in MODELLED) return modelledAxes(MODELLED[body.id], days);
  const { poleRaDec, spinDeg } = body.facts;
  if (!poleRaDec) return { north: ECLIPTIC_NORTH, prime: [1, 0, 0] };
  const [w0, rate] = spinDeg ?? [0, 0];
  const turned = axesFrom(poleRaDec[0] * RAD, poleRaDec[1] * RAD, ((w0 + rate * days) % 360) * RAD);

  if (body.parent) {
    const { north } = turned;
    const offset = offsetFromHost(body.id, days);
    if (offset) {
      const east = unit(cross(north, [-offset[0], -offset[1], -offset[2]]));
      return { north, prime: cross(east, north) };
    }
  }
  return turned;
}

/** Direction from the centre of a world to a place on it, on ecliptic J2000 axes. */
export function outwardAt(world: SolarBody, { lat, lon }: { lat: number; lon: number }, days: number): Vec3 {
  const { north, prime } = axesOf(world, days);
  const east = cross(north, prime);
  const [cosLat, sinLat, cosLon, sinLon] = [Math.cos(lat * RAD), Math.sin(lat * RAD), Math.cos(lon * RAD), Math.sin(lon * RAD)];
  return north.map((x, k) => x * sinLat + (prime[k] * cosLon + east[k] * sinLon) * cosLat) as Vec3;
}

/** Where something that stands on another world is, km from the Sun. */
export function surfacePosition(body: SolarBody, days: number): Vec3 | null {
  const world = getBody(body.parent ?? '');
  const centre = world && positionOf(world.id, days);
  if (!centre || !body.place) return null;
  const [x, y, z] = [...outwardAt(world, body.place, days)];
  const [a = 0, b = a, c = a] = world.facts.radiiKm ?? [world.facts.radiusKm];
  // Worlds this round differ from a ball by less than a dot on the screen
  const radius = Math.min(a ?? 0, b ?? 0) * Math.cos(body.place.lat * RAD) ** 2 + (c ?? 0) * Math.sin(body.place.lat * RAD) ** 2;
  return [centre[0] + x * radius, centre[1] + y * radius, centre[2] + z * radius];
}
