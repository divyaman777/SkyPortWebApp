import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildStructure, deckOf, floorOf, type StructureSpec } from '@/components/sites/models/structures';
import { STRUCTURES } from '../scripts/sites/structures.mjs';

interface Entry { name: string; at: [number, number]; turn?: number; source: string; spec: StructureSpec }
const pads = Object.entries(STRUCTURES as unknown as Record<string, Entry[]>);
const entries = pads.flatMap(([id, list]) => list.map(entry => ({ ...entry, id })));
const boxOf = (spec: StructureSpec) => new THREE.Box3().setFromObject(buildStructure(spec));

function trianglesOf(object: THREE.Object3D): number {
  let count = 0;
  object.traverse(part => {
    if (part instanceof THREE.Mesh) count += (part.geometry.index?.count ?? part.geometry.attributes.position.count) / 3;
  });
  return count;
}

const kindsOf = (kind: StructureSpec['kind']) => entries.filter(({ spec }) => spec.kind === kind);

/** Building every pad takes seconds, and longer on a busy machine. */
const SLOW_MS = 30_000;

describe('structures around launch pads', () => {
  it('names where every size and position comes from', () => {
    for (const { id, name, source } of entries) expect(source, `${id} ${name}`).toBeTruthy();
  });

  it('gives a rocket exactly one thing to stand on', () => {
    for (const [id, list] of pads) {
      const stands = list.filter(({ spec }) => deckOf(spec) !== undefined);
      expect(stands.length, id).toBeLessThanOrEqual(1);
    }
  });

  it('calls a table typical where its size is not published', () => {
    for (const { id, name, source } of kindsOf('launch-table').filter(entry => entry.source === 'typical')) {
      expect(name, `${id}: ${source}`).toContain('(typical)');
    }
  });

  it.each(['rolling-tower', 'swing-tower', 'light-tower'] as const)('builds each %s as high as published', kind => {
    for (const { id, name, spec } of kindsOf(kind)) {
      const { height } = spec as { height: number };
      const top = boxOf(spec).max.y;
      expect(top, `${id} ${name}`).toBeGreaterThan(height * 0.97);
      expect(top, `${id} ${name}`).toBeLessThan(height * 1.06 + 1.5); // railings and cranes on the roof
    }
  });

  it('leaves the rocket free between the folding floors', () => {
    for (const { id, spec, at } of kindsOf('swing-tower')) {
      if (spec.kind !== 'swing-tower') continue;
      const distance = Math.hypot(...at);
      expect(distance - spec.depth / 2, id).toBeGreaterThan(4);
      const rays = new THREE.Raycaster(new THREE.Vector3(distance, 200, 0), new THREE.Vector3(0, -1, 0));
      const hits = rays.intersectObject(buildStructure({ ...spec, crane: undefined, mast: undefined }), true).filter(({ point }) => point.y > 1);
      expect(hits, id).toHaveLength(0);
    }
  });

  it('turns towers towards the rocket', () => {
    for (const { id, name, at, turn = 0 } of [...kindsOf('rolling-tower'), ...kindsOf('swing-tower')]) {
      const angle = THREE.MathUtils.degToRad(turn);
      const towards = (-at[0] * Math.cos(angle) - at[1] * Math.sin(angle)) / Math.hypot(...at);
      expect(towards, `${id} ${name}`).toBeGreaterThan(0.99);
    }
  });

  it('gives the Uchinoura tower and launcher their measured heights, masts on the roof aside', () => {
    const [tower, launcher] = [kindsOf('mu-tower')[0].spec, kindsOf('mu-launcher')[0].spec];
    expect(boxOf(tower).max.y).toBeGreaterThan(46);
    expect(boxOf(tower).max.y).toBeLessThan(60);
    expect(boxOf(launcher).max.y).toBeCloseTo(34, 0);
  });

  it('spreads a lightning tower to the width of its base', () => {
    const { min, max } = boxOf({ kind: 'lightning-tower', height: 75, base: 16, mast: 5 });
    expect(max.x - min.x).toBeGreaterThan(16);
    expect(max.x - min.x).toBeLessThan(18.5);
    expect(max.y).toBeCloseTo(75, 0);
  });

  it('hangs a Soyuz in the opening of its deck, below the feet of those beside it', () => {
    const { spec } = kindsOf('soyuz-pad')[0];
    expect(deckOf(spec)).toBeLessThan(0);
    expect(floorOf(spec)).toBeGreaterThan(0);
  });

  it('stays light enough to draw', () => {
    for (const [id, list] of pads) {
      const triangles = list.reduce((sum, { spec }) => sum + trianglesOf(buildStructure(spec)), 0);
      expect(triangles, id).toBeLessThan(300_000);
    }
  }, SLOW_MS);
});
