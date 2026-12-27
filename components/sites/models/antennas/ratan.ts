/**
 * RATAN-600: a ring 576 m across of 895 aluminium panels, 2 m wide and 11.4 m
 * tall, each of which tips and slides on its own frame. The frames follow photographs.
 */

import * as THREE from 'three';
import { Kit } from '../kit';
import { repeatedAt } from '../repeat';
import { CONCRETE, metal, painted, sheeted } from '../surfaces';

const RATAN = { radius: 288, elements: 895, width: 2, height: 11.4 };
/** Panels lean back a little: this one looks at a source 34 degrees up. */
const LEAN = THREE.MathUtils.degToRad(17);

/** One element, facing the middle of the ring along +z. Far away its frame is left out. */
function element({ isFar }: { isFar: boolean }): THREE.Group {
  const { width, height } = RATAN;
  const kit = new Kit();
  const steel = painted('#cfd0c9');
  const rust = painted('#8f7a68');
  const sheet = sheeted('#d4dadc', { width: width - 0.06, height: height / 6, seam: 0.012, metalness: 0.55, roughness: 0.42, dirt: 0.7 });
  const foot = 1.2;
  kit.box(CONCRETE, [0, -0.2, -1.9], [1.2, 2, 4.6]);
  kit.within(new THREE.Matrix4().makeTranslation(0, foot, 0).multiply(new THREE.Matrix4().makeRotationX(-LEAN)), panel => {
    const half = width / 2 - 0.03;
    panel.quad(sheet, [-half, 0, 0], [half, 0, 0], [half, height, 0], [-half, height, 0]);
    panel.quad(sheet, [half, 0, -0.05], [-half, 0, -0.05], [-half, height, -0.05], [half, height, -0.05]);
    if (isFar) return;
    for (const x of [-half + 0.1, half - 0.1]) panel.bar(steel, [x, 0, -0.16], [x, height, -0.16], 0.09, 0.22, { up: [0, 0, 1] });
    for (let k = 0; k <= 5; k++) panel.bar(steel, [-half, (k / 5) * height, -0.14], [half, (k / 5) * height, -0.14], 0.07, 0.14, { up: [0, 0, 1], isOpen: true });
    // The stiff frame behind the panel
    panel.truss(steel, [0, 0.6, -0.75], [0, height - 0.8, -0.6], { width: 0.9, depth: 0.9, endDepth: 0.5, endWidth: 0.9, bays: 6, chord: 0.09, web: 0.05 });
  });
  if (isFar) return kit.bar(rust, [0, 0.7, -3], [0, 5.4, -2.2], 0.9, 0.2).build();
  // The carriage: posts, drive screws and a rail that points to the middle
  for (const x of [-0.5, 0.5]) kit.bar(rust, [x, 0.7, -3.4], [x, 5, -2.6], 0.16).bar(rust, [x, 0.7, -0.9], [x, 4.8, -2.4], 0.12).bar(metal('#7a7d7e'), [x, 0.86, -4], [x, 0.86, 0.3], 0.1, 0.16);
  kit.bar(rust, [-0.5, 5, -2.6], [0.5, 5, -2.6], 0.16).pipe(metal('#8c9295'), [0, 4.9, -2.6], [0, 6.4, -2.1], 0.07);
  return kit.build();
}

/** The ring is cut into sectors, so that only the ones nearby are drawn in full. */
const SECTORS = 32;
const NEARBY = 140;

export function buildRatan(): THREE.Group {
  const { radius, elements } = RATAN;
  const [near, far] = [element({ isFar: false }), element({ isFar: true })];
  const ring = new THREE.Group();
  for (let sector = 0; sector < SECTORS; sector++) {
    const heading = ((sector + 0.5) / SECTORS) * 2 * Math.PI;
    const middle = new THREE.Vector3(Math.cos(heading) * radius, 0, Math.sin(heading) * radius);
    const own = Array.from({ length: elements }, (_, k) => (k / elements) * 2 * Math.PI)
      .filter(angle => Math.floor((angle / (2 * Math.PI)) * SECTORS) === sector)
      .map(angle => new THREE.Matrix4().makeRotationY(-angle - Math.PI / 2).setPosition(Math.cos(angle) * radius - middle.x, 0, Math.sin(angle) * radius - middle.z));
    const lod = new THREE.LOD();
    lod.position.copy(middle);
    lod.addLevel(repeatedAt(near, own), 0).addLevel(repeatedAt(far, own), NEARBY);
    ring.add(lod);
  }
  return ring;
}
