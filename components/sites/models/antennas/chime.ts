/**
 * CHIME: four half pipes of wire mesh, 100 m long and 20 m wide, that look
 * straight up. Published: focal length 5 m, 22 m from trough to trough, mesh of
 * 2.2 mm wire every 19 mm. Ribs, legs and walkways follow photographs.
 */

import type * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit } from '../kit';
import { rectangle } from '../mounts';
import { CONCRETE, GALVANISED, LIGHT_GREY, metal, WHITE, wireMesh } from '../surfaces';

const CHIME = { length: 100, width: 20, focal: 5, spacing: 22, count: 4, foot: 0.9, ribs: 11, receivers: 78 };

const heightAt = (x: number) => CHIME.foot + (x * x) / (4 * CHIME.focal);

function trough(kit: Kit): void {
  const { length, width, focal, foot, ribs, receivers } = CHIME;
  const half = width / 2;
  const mesh = wireMesh('#b9c0c2', 0.0022, 0.019);
  kit.inTheOpen(mesh).sheet(mesh, (u, v) => { const x = (u - 0.5) * width; return [x, heightAt(x), (0.5 - v) * length]; }, 28, 20);
  // Long rails under the mesh
  for (let k = 0; k <= 16; k++) {
    const x = (k / 16 - 0.5) * width;
    kit.bar(GALVANISED, [x, heightAt(x) - 0.12, -length / 2], [x, heightAt(x) - 0.12, length / 2], 0.09, 0.18);
  }
  const walk = foot + focal + 0.35;
  for (let k = 0; k < ribs; k++) {
    const z = (k / (ribs - 1) - 0.5) * length;
    // A rib of steel plate, bent to the parabola
    const steps = 18;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i, i + 1].map(n => { const x = (n / steps - 0.5) * width; return [x, heightAt(x) - 0.42, z] as Point; });
      kit.bar(WHITE, a, b, 0.24, 0.42);
    }
    for (const side of [-1, 1]) {
      kit.bar(WHITE, [side * (half - 0.2), -0.6, z], [side * (half - 0.2), heightAt(half) - 0.4, z], 0.2);
      kit.bar(WHITE, [side * 6.4, -0.6, z], [side * 6.4, heightAt(6.4) - 0.5, z], 0.18);
      kit.bar(WHITE, [side * (half - 0.2), heightAt(half) - 0.9, z], [side * 6.4, 0.2, z], 0.1, 0.1, { isOpen: true });
      // The legs of the walkway stand through the mesh
      kit.bar(WHITE, [side * 4.6, -0.6, z], [side * 0.62, walk, z], 0.17);
      if (k + 1 < ribs) {
        const next = ((k + 1) / (ribs - 1) - 0.5) * length;
        if (k % 3 === 0) kit.bar(WHITE, [side * (half - 0.2), 0, z], [side * (half - 0.2), heightAt(half) - 0.5, next], 0.07, 0.07, { isOpen: true }).bar(WHITE, [side * (half - 0.2), 0, next], [side * (half - 0.2), heightAt(half) - 0.5, z], 0.07, 0.07, { isOpen: true });
      }
      for (const x of [half - 0.2, 6.4, 4.6]) kit.pipe(CONCRETE, [side * x, -0.8, z], [side * x, 0.12, z], 0.3, { sides: 12, isCapped: true });
    }
  }
  // The walkway on the focal line with lattice sides; the receivers look down from under it
  kit.box(GALVANISED, [0, walk, 0], [1.24, 0.1, length]);
  for (const side of [-0.62, 0.62]) kit.truss(WHITE, [side, walk + 0.6, -length / 2], [side, walk + 0.6, length / 2], { width: 1.2, depth: 0, bays: 50, chord: 0.09, web: 0.055, up: [1, 0, 0] });
  kit.box(LIGHT_GREY, [0, walk - 0.2, 0], [0.65, 0.12, receivers + 10]);
  const step = 0.305 * 4;
  for (let z = -receivers / 2; z <= receivers / 2; z += step) kit.box(metal('#c9b27a'), [0, walk - 0.33, z], [0.34, 0.14, 0.5]);
  // Stairs at the north end
  kit.stair(GALVANISED, WHITE, [0, 0, -length / 2 - 8.6], [0, walk, -length / 2 - 0.9], 0.9);
  kit.deck(GALVANISED, WHITE, rectangle(1.3, 1, [0, -length / 2 - 0.5]), walk, { rails: [1, 3] });
}

export function buildChime(): THREE.Group {
  const kit = new Kit();
  for (let k = 0; k < CHIME.count; k++) kit.at([(k - (CHIME.count - 1) / 2) * CHIME.spacing, 0, 0], 0, trough);
  return kit.build();
}
