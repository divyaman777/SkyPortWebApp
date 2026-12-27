/**
 * Antennas without a dish: hundreds of them stand in a field, and a computer
 * points them all. Published: LOFAR's high-band tiles are 5 x 5 x 0.5 m and its
 * low-band antennas 1.8 m tall with arms of 1.38 m; SKA-Low's antennas are 2 m
 * tall on 1.6 x 1.6 m. The number of teeth on those follows photographs.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit, mix } from '../kit';
import { DARK_GREY, GALVANISED, matt, metal, WHITE, wireMesh } from '../surfaces';

export type FixedAntennaKind = 'lofar-tile' | 'lofar-dipole' | 'skala';
export interface FixedAntennaSpec {
  kind: FixedAntennaKind;
  /** Direction of an edge, degrees clockwise from north. */
  heading?: number;
}

const TILE = { side: 5, height: 0.5, cells: 4 };
const DIPOLE = { height: 1.8, arm: 1.38, mesh: 3 };
const SKALA = { height: 2, width: 1.6, tip: 0.1, foot: 0.12, teeth: 17 };

/** Black foil, tied down between the 4 x 4 elements under it. */
function lofarTile(kit: Kit): void {
  const { side, height, cells } = TILE;
  const foil = matt('#191b1d');
  kit.box(foil, [0, height / 2 - 0.03, 0], [side, height - 0.06, side]);
  kit.sheet(foil, (u, v) => {
    const swell = Math.abs(Math.sin(u * cells * Math.PI) * Math.sin(v * cells * Math.PI));
    return [(u - 0.5) * side, height - 0.055 + 0.055 * swell, (0.5 - v) * side];
  }, cells * 4, cells * 4);
  for (let k = 0; k <= cells; k++) {
    const line = (k / cells - 0.5) * side * 0.995;
    kit.bar(DARK_GREY, [line, height - 0.05, -side / 2], [line, height - 0.05, side / 2], 0.02);
    kit.bar(DARK_GREY, [-side / 2, height - 0.05, line], [side / 2, height - 0.05, line], 0.02);
  }
}

/** A plastic pipe held up by its own four wires, which end in ropes to the ground. */
function lofarDipole(kit: Kit): void {
  const { height, arm, mesh } = DIPOLE;
  kit.sheet(wireMesh('#8a8078', 0.008, 0.15), (u, v) => [(u - 0.5) * mesh, 0.03, (0.5 - v) * mesh], 1, 1);
  kit.pipe(WHITE, [0, 0, 0], [0, height - 0.08, 0], 0.035, { sides: 8 });
  kit.pipe(WHITE, [0, height - 0.1, 0], [0, height, 0], 0.07, { endRadius: 0.05, sides: 8, isCapped: true });
  kit.around(4, part => {
    const head: Point = [0.05, height - 0.05, 0];
    const anchor: Point = [height * 0.97, 0.03, 0];
    const end = mix(head, anchor, arm / Math.hypot(anchor[0] - head[0], anchor[1] - head[1]));
    part.bar(metal('#a8683c'), head, end, 0.012, 0.012, { isOpen: true });
    part.bar(DARK_GREY, end, anchor, 0.012, 0.012, { isOpen: true });
  });
}

/** Four toothed fins round a mast; the teeth get shorter towards the tip. */
function skala(kit: Kit): void {
  const { height, width, tip, foot, teeth } = SKALA;
  const steel = GALVANISED;
  const reach = (up: number) => (width + (tip - width) * up) / 2;
  kit.pipe(DARK_GREY, [0, 0, 0], [0, height, 0], 0.025, { sides: 5 });
  kit.around(4, part => {
    part.bar(steel, [reach(0) * 0.32, foot, 0], [0.03, height, 0], 0.03, 0.02, { isOpen: true });
    for (let k = 0; k < teeth; k++) {
      // Log-periodic: each tooth and each gap is a fixed share shorter than the one below
      const up = (1 - 0.86 ** k) / (1 - 0.86 ** teeth);
      const y = foot + up * (height - foot - 0.04);
      const length = reach(up);
      const start = 0.02 + reach(up) * 0.26 * (k % 2);
      part.quad(steel, [start, y, 0], [length, y, 0], [length * 0.97, y + 0.035 * (1.15 - up), 0], [start, y + 0.035 * (1.15 - up), 0]);
    }
  });
}

const BUILDERS: Record<FixedAntennaKind, (kit: Kit) => void> = { 'lofar-tile': lofarTile, 'lofar-dipole': lofarDipole, skala };

export function buildFixedAntenna({ kind, heading = 0 }: FixedAntennaSpec): THREE.Group {
  const kit = new Kit();
  kit.at([0, 0, 0], -THREE.MathUtils.degToRad(heading), BUILDERS[kind]);
  return kit.build();
}
