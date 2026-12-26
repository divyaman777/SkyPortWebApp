import { describe, expect, it } from 'vitest';
import { closeDateLine, DATE_LINE_SHARE } from '@/lib/cloud-mask.mjs';

describe('clouds at the date line', () => {
  const [width, height] = [320, 4];
  const strip = width * DATE_LINE_SHARE;
  const TODAY = 40;
  const YESTERDAY = 200;

  const blended = () => {
    const mask = new Uint8Array(width * height).fill(TODAY);
    closeDateLine(mask, new Uint8Array(strip * height).fill(YESTERDAY), width, strip);
    return mask;
  };

  it('continue from the day before, which the other side of the line shows', () => {
    const mask = blended();
    for (let row = 0; row < height; row++) expect(mask[row * width]).toBe(YESTERDAY);
  });

  it('change to today without a visible step', () => {
    const row = [...blended().subarray(0, width)];
    const steps = row.slice(1).map((value, x) => row[x] - value);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan((YESTERDAY - TODAY) / 15);
  });

  it('are left alone everywhere else', () => {
    const mask = blended();
    for (let row = 0; row < height; row++) {
      expect(mask.subarray(row * width + strip, (row + 1) * width).every(value => value === TODAY)).toBe(true);
    }
  });
});
