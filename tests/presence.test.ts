import { describe, expect, it } from 'vitest';
import { countOnline } from '@/lib/presence';

const visitor = (isYou = false) => ({ lat: 0, lon: 0, t: 0, isYou });

describe('countOnline', () => {
  it('counts you once, listed or not', () => {
    expect(countOnline([])).toBe(1);
    expect(countOnline([visitor(true)])).toBe(1);
  });

  it('adds everyone else', () => {
    expect(countOnline([visitor(), visitor(true), visitor()])).toBe(3);
    expect(countOnline([visitor(), visitor()])).toBe(3);
  });
});
