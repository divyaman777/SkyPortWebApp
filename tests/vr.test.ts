import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CARD_SIDE_MM, FEWEST, guessPointsPerMm, MOST, mostForCard } from '@/lib/vr/fit';
import { HeadTurn, headingOf } from '@/lib/vr/head-tracker';
import { coverOf, eyePixels, eyesFor, seenThrough, VIEWERS, WIDEST, windowLens } from '@/lib/vr/optics';

const PHONE = { width: 147, height: 68, lensHeight: 34 };
const eyes = eyesFor(VIEWERS.cardboard, PHONE);
const yaw = (radians: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), radians);
const pitch = (radians: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), radians);

describe('the picture for two eyes', () => {
  it('puts each half in the middle of its lens', () => {
    expect((eyes.right.lens.x - eyes.left.lens.x) * PHONE.width).toBeCloseTo(VIEWERS.cardboard.lensesApart, 9);
    expect(eyes.left.lens.x + eyes.right.lens.x).toBeCloseTo(1, 12);
    expect(eyes.left.lens.y).toBe(0.5);
  });

  it('is the same for both, mirrored', () => {
    expect(eyes.left.reach.left).toBe(eyes.right.reach.right);
    expect(eyes.left.reach.right).toBe(eyes.right.reach.left);
  });

  it('reaches as far as each lens shows, and no farther than its rim', () => {
    const { reach } = eyes.left;
    expect(reach.left).toBe(WIDEST);
    // A lens that hardly bends anything shows less than its rim lets through
    const flat = eyesFor({ ...VIEWERS.cardboard, bend: [0, 0] }, PHONE).left.reach;
    expect(flat.right).toBeCloseTo(32 / 39, 9);
    expect(flat.up).toBeCloseTo(34 / 39, 9);
    for (const slope of Object.values(reach)) expect(slope).toBeLessThanOrEqual(WIDEST);
  });

  it('leaves the middle of a lens as it is, and spreads the rest outwards', () => {
    expect(seenThrough(VIEWERS.cardboard, 0.001) / 0.001).toBeCloseTo(1, 5);
    let last = 1;
    for (let slope = 0.1; slope < 1.2; slope += 0.1) {
      const spread = seenThrough(VIEWERS.cardboard, slope) / slope;
      expect(spread).toBeGreaterThan(last);
      last = spread;
    }
  });

  it('is never sharper than the screen nor larger than the phone can afford', () => {
    const sharp = eyePixels(eyes, { width: 2556, height: 4000 }, Infinity);
    expect(sharp.width / eyes.width).toBeCloseTo(2556 / (147 / 39), -1);
    const low = eyePixels(eyes, { width: 2556, height: 900 }, Infinity);
    expect(low.height).toBeLessThanOrEqual(900);
    const cheap = eyePixels(eyes, { width: 2556, height: 1179 }, 1e6);
    expect(cheap.width * cheap.height * 2).toBeLessThan(1.01e6);
    expect(cheap.width / cheap.height).toBeCloseTo(eyes.width / eyes.height, 2);
  });

  it('is covered by one lens for both', () => {
    const { fov, aspect } = coverOf(eyes);
    const high = Math.tan((fov * Math.PI) / 360);
    for (const { reach } of [eyes.left, eyes.right]) {
      expect(Math.max(reach.up, reach.down)).toBeLessThanOrEqual(high + 1e-9);
      expect(Math.max(reach.left, reach.right)).toBeLessThanOrEqual(high * aspect + 1e-9);
    }
  });

  it('shows the same angle along the long side of a window, however it is held', () => {
    const [upright, sideways] = [windowLens(0.46), windowLens(1 / 0.46)];
    expect(upright).toBeCloseTo(88, 9);
    expect(Math.tan((sideways * Math.PI) / 360) / 0.46).toBeCloseTo(Math.tan((88 * Math.PI) / 360), 9);
  });
});

describe('the size of a screen', () => {
  it('is what Apple says: an iPhone 17 is 71.5 mm wide with a screen of 402 points', () => {
    const width = 402 / guessPointsPerMm(true, 3);
    expect(width).toBeGreaterThan(65);
    expect(width).toBeLessThan(71.5);
  });
  it('leaves room for a card on a narrow phone, and starts between its limits', () => {
    for (const [isIPhone, ratio] of [[true, 3], [true, 2], [false, 2.6]] as const) {
      const guess = guessPointsPerMm(isIPhone, ratio);
      expect(CARD_SIDE_MM * guess).toBeLessThan(360);
      expect(guess).toBeGreaterThan(FEWEST);
      expect(guess).toBeLessThan(MOST);
    }
  });
  it('is only measured with a card where the whole card lies on the screen', () => {
    const small = guessPointsPerMm(true, 2);
    expect(mostForCard(320, small)).toBeNull(); // the first iPhone SE is narrower than a card
    for (const width of [360, 375, 412, 440]) {
      const most = mostForCard(width, small)!;
      expect(most * CARD_SIDE_MM, `${width}`).toBeLessThanOrEqual(width);
      expect(most).toBeGreaterThan(small);
      expect(most).toBeLessThanOrEqual(MOST);
    }
  });
});

describe('the head', () => {
  const RATE = 1 / 60;
  function turnedAt(speed: number, seconds = 0.5): HeadTurn {
    const head = new HeadTurn();
    for (let k = 0; k * RATE <= seconds; k++) head.add(yaw(speed * k * RATE), k * RATE);
    return head;
  }

  it('is where it will be when the picture is seen', () => {
    const head = turnedAt(2);
    const last = 30 * RATE;
    const guessed = head.at(last + 0.01, new THREE.Quaternion());
    expect(guessed.angleTo(yaw(2 * (last + 0.04)))).toBeLessThan(0.004);
  });

  it('does not move while it only trembles', () => {
    const head = new HeadTurn();
    for (let k = 0; k < 60; k++) head.add(yaw(0.0004 * (k % 2)), k * RATE);
    expect(head.at(1.02, new THREE.Quaternion()).angleTo(yaw(0))).toBeLessThan(0.0006);
  });

  it('does not run away when the phone goes silent', () => {
    const guessed = turnedAt(3).at(10, new THREE.Quaternion());
    expect(guessed.angleTo(yaw(1.5))).toBeLessThan(0.16);
  });

  it('knows its front while it looks up, down and to the side', () => {
    for (const heading of [-2.5, -0.4, 0, 1.2, 3]) {
      for (const up of [-1.5, -1.2, 0, 0.7, 1.35, 1.5]) {
        const found = headingOf(yaw(heading).multiply(pitch(up)));
        expect(Math.abs(Math.atan2(Math.sin(found - heading), Math.cos(found - heading))), `${heading} ${up}`).toBeLessThan(1e-6);
      }
    }
  });
});
