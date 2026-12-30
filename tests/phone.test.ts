import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { detentHeights, resist, settle } from '@/lib/phone/detents';
import { plainWords } from '@/lib/phone/plain-words';
import { advanceRoom, aimAtRoom, areaWithin, cover, isCovered, nextRoomIn, roomIn } from '@/lib/phone/room';
import { frameEarth, phoneGlobeArea, phoneGlobeDistance, focalLength, GLOBE_FOV } from '@/lib/start/framing';
import { EARTH_RADIUS } from '@/lib/space-scale';

const PHONE = { width: 390, height: 844 };
const PHONES = [PHONE, { width: 390, height: 664 }, { width: 360, height: 640 }, { width: 430, height: 932 }, { width: 844, height: 390 }];

describe('the room that bars and sheets leave free', () => {
  afterEach(() => {
    ['top', 'tabs', 'sheet'].forEach(name => cover(name, null));
    advanceRoom();
  });

  it('is the whole window while nothing covers it', () => {
    expect(isCovered()).toBe(false);
    expect(roomIn(PHONE)).toEqual({ left: 0, top: 0, ...PHONE });
  });

  it('counts the largest cover on each side, not their sum', () => {
    cover('top', { top: 56 });
    cover('tabs', { bottom: 56 });
    cover('sheet', { bottom: 300 });
    expect(nextRoomIn(PHONE)).toEqual({ left: 0, top: 56, width: 390, height: 488 });
    cover('sheet', null);
    expect(nextRoomIn(PHONE).height).toBe(732);
  });

  it('glides to its new size and arrives', () => {
    cover('sheet', { bottom: 400 });
    advanceRoom(1 / 60);
    const first = roomIn(PHONE).height;
    expect(first).toBeLessThan(844);
    expect(first).toBeGreaterThan(444);
    for (let i = 0; i < 90; i++) advanceRoom(1 / 60);
    expect(roomIn(PHONE).height).toBe(444);
  });

  it('never gets too small to draw in', () => {
    for (const size of PHONES) {
      const room = areaWithin(size, { top: 300, right: 500, bottom: 900, left: 500 });
      expect(room.width).toBeGreaterThanOrEqual(120);
      expect(room.height).toBeGreaterThanOrEqual(120);
      expect(room.left + room.width).toBeLessThanOrEqual(size.width);
      expect(room.top + room.height).toBeLessThanOrEqual(size.height);
    }
  });

  it('puts what the camera looks at in the middle of the room', () => {
    const camera = new THREE.PerspectiveCamera(45, PHONE.width / PHONE.height, 0.1, 100);
    camera.position.set(0, 0, 10);
    const room = { left: 0, top: 56, width: 390, height: 400 };
    aimAtRoom(camera, PHONE, room);
    camera.updateMatrixWorld();
    const target = new THREE.Vector3(0, 0, 0).project(camera);
    expect(((target.x + 1) / 2) * PHONE.width).toBeCloseTo(195, 3);
    expect(((1 - target.y) / 2) * PHONE.height).toBeCloseTo(256, 3);
  });

  it('leaves the camera as it was on a computer', () => {
    const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 100);
    const before = camera.projectionMatrix.toArray();
    aimAtRoom(camera, { width: 1500, height: 1000 }, { left: 0, top: 0, width: 1500, height: 1000 });
    expect(camera.view).toBeNull();
    expect(camera.projectionMatrix.toArray()).toEqual(before);
  });
});

describe('the heights of a sheet', () => {
  const heights = detentHeights(844, 180, 60);

  it('grow from low to full on every phone', () => {
    for (const { height } of PHONES) {
      const { peek, half, full } = detentHeights(height, 180, 60);
      expect(peek).toBeLessThanOrEqual(half);
      expect(half).toBeLessThanOrEqual(full);
      expect(full).toBeLessThanOrEqual(height);
    }
  });

  it('a sheet let go goes to the nearest', () => {
    expect(settle(heights.half + 30, 0, heights, true)).toBe('half');
    expect(settle(heights.full - 30, 0, heights, true)).toBe('full');
    expect(settle(heights.peek + 10, 0, heights, true)).toBe('peek');
  });

  it('a flick carries it on', () => {
    expect(settle(heights.peek + 20, 1500, heights, true)).toBe('half');
    expect(settle(heights.half, -1800, heights, true)).toBe('peek');
  });

  it('closes when pushed off the screen, but only a sheet that may', () => {
    expect(settle(40, -300, heights, true)).toBe('closed');
    expect(settle(40, -300, heights, false)).toBe('peek');
  });

  it('gives way less and less past its ends', () => {
    expect(resist(heights.full + 100, heights, heights.peek)).toBeCloseTo(heights.full + 12);
    expect(resist(heights.peek - 100, heights, heights.peek)).toBeCloseTo(heights.peek - 35);
    expect(resist(heights.half, heights, heights.peek)).toBe(heights.half);
  });
});

describe('the Earth on a phone', () => {
  it('fits between the logo and the tabs', () => {
    for (const { width, height } of PHONES) {
      const area = phoneGlobeArea(width, height);
      const distance = phoneGlobeDistance(area);
      const radius = (EARTH_RADIUS / Math.sqrt(distance ** 2 - EARTH_RADIUS ** 2)) * focalLength(area.height);
      expect(radius).toBeCloseTo(Math.min(area.width, area.height) * 0.44, 3);
      expect(GLOBE_FOV).toBe(45);
      expect(frameEarth(area, { width, height }, 0, distance)).toEqual({ distance, shiftX: 0, shiftY: 0 });
    }
  });
});

describe('plain words', () => {
  it('turns terminal headings into sentences and keeps abbreviations', () => {
    expect(plainWords('ORBITAL_PARAMETERS')).toBe('Orbital parameters');
    expect(plainWords('NORAD ID')).toBe('NORAD ID');
  });
});
