/**
 * New Glenn as it has flown: white, with a dark module carrying four fins on
 * top of the first stage and heat protection around its engines. Placed after
 * photographs of its launches with ESCAPADE and BlueBird 7.
 */

import { spread, type Kit } from './kit';
import { addCover, addDuct, addFin, FINISHES } from './parts';
import { addBody, addFairing, type Bench } from './stack';

const RADIUS = 3.5;
const FIN = { base: 51.2, height: 4.7 };

/** A fin of the forward module, folded against it under its fairing. */
function addForwardFin(kit: Kit, heading: number): void {
  const row = (share: number, halfWidth: number, depth: number) => ({ height: FIN.base + share * FIN.height, body: RADIUS, halfWidth, depth });
  addCover(kit, FINISHES.black, heading, [row(0, 0.9, 0.05), row(0.12, 1.25, 0.6), row(0.6, 1.25, 0.62), row(0.85, 0.9, 0.35), row(1, 0.6, 0.05)], 0.22);
}

export function buildNewGlenn(bench: Bench): void {
  const { kit } = bench;
  addBody(bench);
  addFairing(bench);
  for (const heading of spread(4, 45)) addForwardFin(kit, heading);
  // Strakes, which let the stage glide back
  for (const heading of [90, 270]) addFin(kit, FINISHES.black, heading, RADIUS, 4.6, { root: 20, tip: 8.5, span: 1.7, sweep: 10.5, thickness: 0.42 });
  for (const heading of [20, 200]) {
    addDuct(kit, FINISHES.black, heading, RADIUS, 10.6, 29.6, 0.62, 0.22);
    addDuct(kit, FINISHES.black, heading, RADIUS, 33, 48.6, 0.62, 0.22);
  }
  // Six folded legs under flush doors in the engine module
  for (const heading of spread(6, 0)) {
    const row = (height: number, halfWidth: number, depth: number) => ({ height, body: RADIUS, halfWidth, depth });
    addCover(kit, FINISHES.cork, heading, [row(2, 0.62, 0.05), row(2.2, 0.62, 0.13), row(8.6, 0.5, 0.13), row(8.9, 0.5, 0.05)], 0.12);
  }
}
