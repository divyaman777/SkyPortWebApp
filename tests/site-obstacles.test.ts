import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { isSightBlocked, type Obstacle } from '@/components/sites/obstacles';

const dishAt = (x: number, z: number): Obstacle => ({ x, z, radius: 9, bottom: 0, top: 25 });
const target = new THREE.Vector3(0, 10, 0);
const eye = new THREE.Vector3(100, 20, 0);

describe('the view of a site on arrival', () => {
  it('is blocked by a dish that stands between it and the camera', () => {
    expect(isSightBlocked(target, eye, [dishAt(50, 3)])).toBe(true);
  });

  it('is blocked by a dish that the camera would stand in', () => {
    expect(isSightBlocked(target, eye, [dishAt(100, 0)])).toBe(true);
  });

  it('is free where the neighbour stands aside or lies far below the line of sight', () => {
    expect(isSightBlocked(target, eye, [dishAt(50, 40)])).toBe(false);
    expect(isSightBlocked(target, new THREE.Vector3(100, 90, 0), [{ ...dishAt(90, 0), top: 12 }])).toBe(false);
  });

  it('is not blocked by the thing one looks at', () => {
    expect(isSightBlocked(target, eye, [dishAt(0, 0)])).toBe(false);
  });
});
