import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bandsBetween, rimOf, ringsBelow } from '@/components/sites/ground-rim';

const SIDE = 5;
const rim = rimOf(SIDE);

describe('the rim of a square of ground', () => {
  it('goes once around the square', () => {
    expect(rim).toHaveLength(4 * (SIDE - 1));
    expect(new Set(rim.map(({ point }) => point)).size).toBe(rim.length);
  });

  it('reaches outwards below the ground next to it, facing up, before it goes down', () => {
    const rings = rim.map(({ point, out }) => {
      const own = [(point % SIDE) * 100, 0, Math.floor(point / SIDE) * 100];
      return [own, ...ringsBelow(own, out, 50)];
    });
    const place = (index: number) => new THREE.Vector3(...rings[index % rim.length][Math.floor(index / rim.length)]);
    const triangles = bandsBetween([0, 1, 2].map(ring => (k: number) => ring * rim.length + k), rim.length);
    const middle = new THREE.Vector3(200, 0, 200);
    for (let k = 0; k < triangles.length; k += 3) {
      const [a, b, c] = triangles.slice(k, k + 3).map(place);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const isLip = k < triangles.length / 2;
      if (isLip) expect(normal.y).toBeGreaterThan(0.9);
      else expect(normal.dot(a.clone().sub(middle))).toBeGreaterThan(0);
    }
  });
});
