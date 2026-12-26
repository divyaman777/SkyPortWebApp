/** What stands around a launch pad. Heights are published ones; positions come from maps and aerial photos. */

import * as THREE from 'three';
import { Assembly, CONCRETE, DARK, GREY, paint, ring, STEEL, WHITE, type Point } from './assembly';

export type StructureSpec =
  | { kind: 'lightning-tower'; height: number; isRedWhite?: boolean; mast?: number }
  | { kind: 'launch-tower'; height: number; side: number; color?: string; arms?: boolean; isClad?: boolean }
  | { kind: 'catch-tower'; height: number; side: number }
  | { kind: 'building'; height: number; width: number; depth: number; color?: string; door?: boolean }
  | { kind: 'water-tower'; height: number }
  | { kind: 'mobile-launcher' };

const RED = paint('#b8392f', { roughness: 0.6 });

function lightningTower({ height, isRedWhite, mast = height * 0.16 }: Extract<StructureSpec, { kind: 'lightning-tower' }>): Assembly {
  const build = new Assembly();
  const steel = height - mast;
  const width = Math.max(3, height * 0.075);
  const sections = isRedWhite ? 7 : 1;
  for (let k = 0; k < sections; k++) {
    const [low, high] = [width * (1 - 0.72 * (k / sections)), width * (1 - 0.72 * ((k + 1) / sections))];
    build.lattice(isRedWhite ? (k % 2 ? WHITE : RED) : STEEL, [0, (steel * k) / sections, 0], steel / sections, low, high, Math.max(2, Math.round(steel / sections / 9)), 0.34);
  }
  build.tube(WHITE, [0, steel - 1, 0], [0, height, 0], 0.42, 0.1, 10);
  build.box(CONCRETE, [0, 0.1, 0], [width * 1.35, 1, width * 1.35]);
  return build;
}

function launchTower({ height, side, color = '#8b9094', arms = true, isClad }: Extract<StructureSpec, { kind: 'launch-tower' }>): Assembly {
  const build = new Assembly();
  const steel = paint(color, { roughness: 0.6, metalness: 0.3 });
  const storeys = Math.max(4, Math.round(height / 6.1));
  build.lattice(steel, [0, 0, 0], height, side, side, storeys, side * 0.055);
  for (let k = 1; k <= storeys; k++) build.box(steel, [0, (height * k) / storeys, 0], [side * 1.04, 0.22, side * 1.04]);
  if (isClad) build.box(paint(color, { roughness: 0.5, metalness: 0.2 }), [0, height * 0.55, 0], [side * 0.97, height * 0.86, side * 0.97]);
  build.box(DARK, [0, height / 2, 0], [side * 0.3, height, side * 0.3]); // lift shaft
  build.tube(WHITE, [0, height, 0], [0, height + height * 0.06, 0], 0.25, 0.08, 8);
  if (arms) {
    for (const share of [0.42, 0.66, 0.88]) {
      const y = height * share;
      build.box(steel, [side * 0.5 + side * 0.35, y, 0], [side * 0.7, 2.4, 1.6]);
    }
  }
  return build;
}

/** SpaceX's tower at Starbase, with the two arms that stack the rocket and catch the booster. */
function catchTower({ height, side }: Extract<StructureSpec, { kind: 'catch-tower' }>): Assembly {
  const build = new Assembly();
  const steel = paint('#3b4044', { roughness: 0.55, metalness: 0.4 });
  build.lattice(steel, [0, 0, 0], height, side, side, 11, 1.1);
  const y = height * 0.62;
  build.box(steel, [side * 0.55, y, 0], [side * 0.35, 9, side * 1.25]);
  for (const z of [-1, 1]) {
    build.beam(steel, [side * 0.7, y, z * side * 0.6], [side * 0.7 + 24, y, z * 6.4], 2.4);
    build.beam(steel, [side * 0.7, y + 4, z * side * 0.6], [side * 0.7 + 14, y + 1, z * 6.2], 0.9);
  }
  build.tube(WHITE, [0, height, 0], [0, height + 3, 0], 0.2, 0.06, 8);
  return build;
}

function building({ height, width, depth, color = '#dfe2e2', door = true }: Extract<StructureSpec, { kind: 'building' }>): Assembly {
  const build = new Assembly();
  const skin = paint(color, { roughness: 0.7 });
  build.box(skin, [0, height / 2 - 1, 0], [width, height + 2, depth]);
  for (let y = 8; y < height; y += 8) build.box(GREY, [0, y, 0], [width + 0.1, 0.18, depth + 0.1]);
  build.box(GREY, [0, height + 0.3, 0], [width * 1.01, 0.8, depth * 1.01]);
  if (door) build.box(DARK, [0, height * 0.4, depth / 2 + 0.05], [Math.min(width * 0.5, 16), height * 0.8, 0.2]);
  return build;
}

function waterTower({ height }: Extract<StructureSpec, { kind: 'water-tower' }>): Assembly {
  const build = new Assembly();
  const r = height * 0.09;
  const middle = height - r;
  build.at(WHITE, new THREE.SphereGeometry(r, 40, 24), [0, middle, 0]);
  build.tube(WHITE, [0, 0, 0], [0, middle, 0], r * 0.16, r * 0.16, 16);
  ring(6, r * 1.02, middle).forEach(([x, y, z]) => build.tube(WHITE, [x * 1.35, -0.5, z * 1.35], [x, y, z], 0.42, 0.34, 10));
  for (const share of [0.33, 0.66]) {
    const posts = ring(6, r * (1.38 - 0.36 * share), middle * share);
    posts.forEach((post, k) => build.beam(WHITE, post, posts[(k + 1) % 6], 0.24));
  }
  return build;
}

/** Sizes from NASA's Mobile Launcher 1 fact sheet. */
const ML1 = { height: 121.9, length: 50.3, width: 41.1, baseHeight: 7.6, deck: 14.3, tower: 105.2, side: 12.2, holeWidth: 10.4, holeLength: 19.5, floor: 6.1 };

/** The rocket stands at the origin, on the deck; the tower rises to its north. */
function mobileLauncher(): Assembly {
  const build = new Assembly();
  const steel = paint('#8f959a', { roughness: 0.6, metalness: 0.25 });
  const under = ML1.deck - ML1.baseHeight;
  const towerZ = -(ML1.holeLength / 2 + ML1.side / 2 + 3);
  // The base is a frame around the hole for the flames
  const [w, l] = [ML1.width, ML1.length];
  const centreZ = towerZ + ML1.side / 2 + 6;
  const y = under + ML1.baseHeight / 2;
  const sideWidth = (w - ML1.holeWidth) / 2;
  for (const s of [-1, 1]) build.box(steel, [s * (ML1.holeWidth / 2 + sideWidth / 2), y, centreZ], [sideWidth, ML1.baseHeight, l]);
  const back = centreZ - l / 2;
  const front = centreZ + l / 2;
  build.box(steel, [0, y, (back - ML1.holeLength / 2) / 2], [ML1.holeWidth, ML1.baseHeight, -ML1.holeLength / 2 - back]);
  build.box(steel, [0, y, (front + ML1.holeLength / 2) / 2], [ML1.holeWidth, ML1.baseHeight, front - ML1.holeLength / 2]);
  for (const x of [-w * 0.4, w * 0.4]) for (const z of [back + 5, centreZ, front - 5]) build.tube(steel, [x, -0.5, z], [x, under, z], 1.1, 1.1, 14);
  build.lattice(steel, [0, ML1.deck, towerZ], ML1.tower, ML1.side, ML1.side, Math.round(ML1.tower / ML1.floor), 0.75);
  build.box(DARK, [0, ML1.deck + ML1.tower / 2, towerZ - 2], [3.6, ML1.tower, 3.6]);
  for (let level = ML1.floor; level < ML1.tower; level += ML1.floor) build.box(steel, [0, ML1.deck + level, towerZ], [ML1.side, 0.2, ML1.side]);
  // Umbilical arms, swung back to the edge of the rocket's 8.4 m core
  for (const share of [0.2, 0.38, 0.55, 0.68, 0.8]) {
    const armY = ML1.deck + ML1.tower * share;
    const [from, to]: Point[] = [[2, armY, towerZ + ML1.side / 2], [2, armY, -4.9]];
    build.beam(steel, from, to, 1.5).beam(steel, [2, armY + 2.4, from[2]], [2, armY + 2.4, to[2]], 0.5);
  }
  return build;
}

export function buildStructure(spec: StructureSpec): THREE.Group {
  switch (spec.kind) {
    case 'lightning-tower': return lightningTower(spec).build();
    case 'launch-tower': return launchTower(spec).build();
    case 'catch-tower': return catchTower(spec).build();
    case 'building': return building(spec).build();
    case 'water-tower': return waterTower(spec).build();
    case 'mobile-launcher': return mobileLauncher().build();
  }
}

export const MOBILE_LAUNCHER_DECK = ML1.deck;

/** A person, 1.8 m tall, to show how big everything is. */
export function buildPerson(): THREE.Group {
  const build = new Assembly();
  const suit = paint('#e8762c', { roughness: 0.8 });
  const skin = paint('#8d5b3e', { roughness: 0.8 });
  for (const side of [-1, 1]) {
    build.tube(DARK, [side * 0.1, 0, 0], [side * 0.09, 0.85, 0], 0.075, 0.09, 10);
    build.tube(suit, [side * 0.24, 0.82, 0], [side * 0.2, 1.42, 0], 0.045, 0.06, 8);
  }
  build.lathe(suit, [[0.15, 0.82], [0.17, 1.1], [0.2, 1.4], [0.07, 1.5]], [0, 0, 0], 16);
  build.at(skin, new THREE.SphereGeometry(0.115, 16, 12), [0, 1.66, 0]);
  build.at(WHITE, new THREE.SphereGeometry(0.128, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2), [0, 1.68, 0]);
  return build.build();
}
