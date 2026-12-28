/**
 * vehicles.ts
 *
 * The two stages as they fly: the launch pad's Starship (sites/models/rocket),
 * taken apart, with flaps that turn, a slot that opens and engines that light up.
 * A vehicle's own axes: metres, y to its nose from its lower end, x to the side with the tiles.
 */

import * as THREE from 'three';
import { ROCKET_SHAPES } from '@/lib/sites/rocket-shapes';
import { disposeRocket } from '../sites/models/rocket';
import { around, Kit, spread } from '../sites/models/rocket/kit';
import { Markings } from '../sites/models/rocket/markings';
import { levelsOf } from '../sites/models/rocket/stack';
import { addBooster, addFlap, addShip, flapPlace, flapsOf, flapSide, type Flap } from '../sites/models/rocket/starship';
import { revolve } from '../sites/models/rocket/kit';
import { newSkin, putOnSkin, type ColdWall, type Skin } from './skin';

const SHAPE = ROCKET_SHAPES['starship-v3'];
/** Where the ship sits on the booster, metres above the booster's engines. */
export const STAGES_MEET = levelsOf(SHAPE)[1].top;
export const SHIP_LENGTH = SHAPE.height - STAGES_MEET;
export const BODY_RADIUS = 4.5;
export const NOSE_LENGTH = SHAPE.nose.length;

/** A ring of equal engines: how many, how far from the middle, the heading of the first. */
export interface EngineRing { count: number; radius: number; start: number; exit: number }
/** From the middle outwards, in the order in which they are switched off last. */
export const BOOSTER_ENGINES: EngineRing[] = [
  { count: 3, radius: 0.85, start: 0, exit: 0.65 }, { count: 10, radius: 2.35, start: 0, exit: 0.65 }, { count: 20, radius: 4.16, start: 0, exit: 0.65 },
];
export const SHIP_ENGINES: EngineRing[] = [{ count: 3, radius: 0.95, start: 0, exit: 0.65 }, { count: 3, radius: 2.9, start: 60, exit: 1.2 }];

const BOOSTER_COLD: ColdWall[] = [[2.6, 45, 1], [46, 66.5, 0.92]];
const SHIP_COLD: ColdWall[] = [[3.5, 27, 0.85]];

export interface Vehicle {
  root: THREE.Group;
  skin: Skin;
  dispose(): void;
}
export interface Ship extends Vehicle {
  /** 0 = in line with the hull, 1 = folded back against the lee side. */
  foldFlaps(forward: number, aft: number): void;
  openSlot(isOpen: boolean): void;
}

function finished(root: THREE.Group, walls: ColdWall[]): Vehicle {
  const skin = newSkin();
  const materials = putOnSkin(root, skin, walls);
  return {
    root, skin,
    dispose: () => {
      disposeRocket(root);
      materials.forEach(material => material.dispose());
    },
  };
}

export function buildBooster(): Vehicle {
  const kit = new Kit();
  addBooster({ kit, marks: new Markings(), shape: SHAPE, levels: levelsOf(SHAPE) }, STAGES_MEET);
  return finished(kit.build(), BOOSTER_COLD);
}

const FLAP_FOLD = THREE.MathUtils.degToRad(72);

/** A flap on a hinge of its own, so that it can turn. */
function hinged(flap: Flap): THREE.Group {
  const kit = new Kit();
  addFlap(kit, flap);
  const hinge = new THREE.Group();
  flapPlace(flap).decompose(hinge.position, hinge.quaternion, hinge.scale);
  const leaf = kit.build();
  leaf.userData.towardsLee = flapSide(flap);
  hinge.add(leaf);
  return hinge;
}

/** The slot in the lee side that satellites leave through, one after the other. */
export const SLOT = { bottom: SHIP_LENGTH - NOSE_LENGTH - 2.6, top: SHIP_LENGTH - NOSE_LENGTH - 1.35, heading: 270, span: 96 };

function openSlotMesh(): THREE.Mesh {
  const hole = revolve([[BODY_RADIUS + 0.03, SLOT.bottom + 0.06], [BODY_RADIUS + 0.03, SLOT.top - 0.06]], { segments: 96, heading: SLOT.heading, span: SLOT.span - 2 });
  return new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ color: '#020203' }));
}

export function buildShip(): Ship {
  const kit = new Kit();
  const shape = { ...SHAPE, height: SHIP_LENGTH };
  addShip({ kit, marks: new Markings(), shape, levels: [] }, 0);
  const root = kit.build();
  const flaps = flapsOf(SHIP_LENGTH).map(flap => ({ flap, hinge: hinged(flap) }));
  flaps.forEach(({ hinge }) => root.add(hinge));
  const vehicle = finished(root, SHIP_COLD);
  const slot = openSlotMesh();
  slot.visible = false;
  root.add(slot);
  return {
    ...vehicle,
    foldFlaps: (forward, aft) => {
      for (const { flap, hinge } of flaps) {
        const [leaf] = hinge.children;
        leaf.rotation.y = leaf.userData.towardsLee * FLAP_FOLD * (flap.isForward ? forward : aft);
      }
    },
    openSlot: isOpen => { slot.visible = isOpen; },
  };
}

/** Which engines burn, ring by ring from the middle; where only some of a ring do, they are spread evenly. */
export function litEngines(rings: readonly EngineRing[], burning: number): boolean[] {
  let left = burning;
  return rings.flatMap(({ count }) => {
    const lit = Math.min(count, Math.max(0, left));
    left -= lit;
    return Array.from({ length: count }, (_, k) => Math.floor(((k + 1) * lit) / count - 1e-6) !== Math.floor((k * lit) / count - 1e-6));
  });
}

/** Bright discs in the bells of the engines that burn. */
export class EngineGlow {
  readonly mesh: THREE.InstancedMesh;
  private readonly places: THREE.Matrix4[] = [];
  private burning = -1;

  constructor(private readonly rings: EngineRing[], height: number) {
    const total = rings.reduce((sum, { count }) => sum + count, 0);
    const material = new THREE.MeshBasicMaterial({ color: '#ffe3ea', toneMapped: false, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.94, 24).rotateX(Math.PI / 2), material, total);
    for (const { count, radius, start, exit } of rings) {
      for (const heading of spread(count, start)) this.places.push(new THREE.Matrix4().makeScale(exit, 1, exit).setPosition(...around(radius, heading, height)));
    }
    this.mesh.frustumCulled = false;
  }

  /** @param burning engines, from the middle outwards */
  show(burning: number): void {
    this.mesh.visible = burning > 0;
    if (burning === this.burning) return;
    this.burning = burning;
    const lit = this.places.filter((_, k) => litEngines(this.rings, burning)[k]);
    lit.forEach((place, k) => this.mesh.setMatrixAt(k, place));
    this.mesh.count = lit.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
