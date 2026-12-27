/** Every active satellite over the horizon of a place, worked out from the catalogue on the visitor's device. */

import { propagate, twoline2satrec } from 'satellite.js';
import type { Catalog } from '../catalog';
import type { Vec3 } from '../frames';
import { getTLE, lookAnglesFrom } from '../satellite-engine';
import { REGISTRY_BY_NORAD } from '../satellite-registry';
import { isStarlink } from '../starlink-links';
import type { Crowd, CrowdMember, Place } from './evening';

/** So long the shutter stays open, in as many steps as a smooth line needs. */
export const CROWD_MINUTES = 3;
const TRACK_STEPS = 12;
/** So many at a time, so that the page goes on answering. */
const BATCH = 1500;

type Orbit = [name: string, line1: string, line2: string];

const breathe = () => new Promise<void>(resolve => setTimeout(resolve));

/** The catalogue leaves out the satellites that have a model of their own in the app. */
const orbitsOf = ({ entries }: Catalog): Orbit[] => [
  ...[...REGISTRY_BY_NORAD.values()].flatMap(({ name, noradId, status }): Orbit[] => {
    const tle = status === 'INACTIVE' ? null : getTLE(noradId);
    return tle ? [[name, tle.line1, tle.line2]] : [];
  }),
  ...entries.map(({ name, line1, line2 }): Orbit => [name, line1, line2]),
];

function memberFrom([name, line1, line2]: Orbit, { lat, lon }: Place, at: Date): CrowdMember | null {
  const satrec = twoline2satrec(line1, line2);
  const placeAt = (date: Date): Vec3 | null => {
    const position = propagate(satrec, date)?.position;
    return position && typeof position !== 'boolean' && Number.isFinite(position.x) ? [position.x, position.y, position.z] : null;
  };
  const now = placeAt(at);
  if (!now || lookAnglesFrom(lat, lon, now, at).elevation <= 0) return null;
  const track = [now];
  for (let step = 1; step <= TRACK_STEPS; step++) {
    const next = placeAt(new Date(at.getTime() + (step / TRACK_STEPS) * CROWD_MINUTES * 60_000));
    if (!next) break;
    track.push(next);
  }
  return { name, isStarlink: isStarlink(name), track };
}

export async function gatherCrowd(place: Place, at: Date, catalog: Catalog): Promise<Crowd> {
  const members: CrowdMember[] = [];
  const orbits = orbitsOf(catalog);
  for (let k = 0; k < orbits.length; k++) {
    if (k % BATCH === BATCH - 1) await breathe();
    const member = memberFrom(orbits[k], place, at);
    if (member) members.push(member);
  }
  return { kind: 'crowd', at, members, starlinks: members.filter(member => member.isStarlink).length };
}
