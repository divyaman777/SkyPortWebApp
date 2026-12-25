/**
 * Runs SGP4 for the whole catalogue off the main thread. For a requested
 * moment it returns every satellite's position and velocity, laid out as RGBA
 * texels ready for the GPU.
 */

import { propagate, twoline2satrec, type SatRec } from 'satellite.js';
import { findLaserLinks } from './starlink-links';

export type CatalogRequest =
  | { type: 'load'; lines: [string, string][]; laserSats: Uint32Array; texelCount: number }
  | { type: 'keyframe'; ms: number; withLinks: boolean };

export interface CatalogKeyframe {
  ms: number;
  positions: Float32Array; // x, y, z in km, then 1 if valid
  velocities: Float32Array; // km/s
  links: Uint32Array | null;
}

let satellites: SatRec[] = [];
let laserSats = new Uint32Array();
let texelCount = 0;

function computeKeyframe(ms: number, withLinks: boolean): CatalogKeyframe {
  const date = new Date(ms);
  const positions = new Float32Array(texelCount * 4);
  const velocities = new Float32Array(texelCount * 4);
  satellites.forEach((satrec, i) => {
    const { position, velocity } = propagate(satrec, date);
    if (!position || typeof position === 'boolean' || !velocity || typeof velocity === 'boolean') return;
    if (!Number.isFinite(position.x)) return;
    positions.set([position.x, position.y, position.z, 1], i * 4);
    velocities.set([velocity.x, velocity.y, velocity.z, 0], i * 4);
  });
  return { ms, positions, velocities, links: withLinks ? findLaserLinks(positions, velocities, laserSats) : null };
}

const scope = self as unknown as {
  onmessage: (event: MessageEvent<CatalogRequest>) => void;
  postMessage: (message: CatalogKeyframe, transfer: Transferable[]) => void;
};

scope.onmessage = ({ data }) => {
  if (data.type === 'load') {
    satellites = data.lines.map(([line1, line2]) => twoline2satrec(line1, line2));
    laserSats = data.laserSats as Uint32Array<ArrayBuffer>;
    texelCount = data.texelCount;
    return;
  }
  const keyframe = computeKeyframe(data.ms, data.withLinks);
  const transfer: Transferable[] = [keyframe.positions.buffer, keyframe.velocities.buffer];
  if (keyframe.links) transfer.push(keyframe.links.buffer);
  scope.postMessage(keyframe, transfer);
};
