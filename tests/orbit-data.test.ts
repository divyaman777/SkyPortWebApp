import { describe, expect, it } from 'vitest';
import { propagate, twoline2satrec, type EciVec3 } from 'satellite.js';
import { encodeNoradId, noradIdOf } from '@/lib/norad-id.mjs';
import { ommToTle, parseOmmCsv } from '../scripts/omm-to-tle.mjs';

const HEADER = 'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,' +
  'EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT';

describe('catalogue numbers in five characters', () => {
  it('writes six-digit numbers the official way, skipping I and O', () => {
    expect(encodeNoradId(900)).toBe('00900');
    expect(encodeNoradId(99999)).toBe('99999');
    expect(encodeNoradId(100000)).toBe('A0000');
    expect(encodeNoradId(182345)).toBe('J2345'); // 18 is J
    expect(encodeNoradId(230001)).toBe('P0001'); // 23 is P
    expect(encodeNoradId(339999)).toBe('Z9999');
  });

  it('refuses numbers that do not fit', () => {
    for (const n of [0, -1, 340000, 799500000, NaN, 1.5]) expect(encodeNoradId(n)).toBeNull();
  });

  it('reads back every number it can write', () => {
    for (let n = 1; n <= 339999; n += 7) {
      if (noradIdOf(`1 ${encodeNoradId(n)}U`) !== n) expect.fail(`${n} was read back wrongly`);
    }
  });
});

describe('orbit data as two-line elements', () => {
  // CelesTrak's CSV rows, and the lines it published itself for the same measurements
  it.each([
    [
      'STARLINK-3906,2022-051BB,2026-12-25T04:27:31.740192,15.90791288,.00014696,53.1528,229.5139,171.9526,188.1525,0,U,52585,999,25578,.52125952E-3,.163077E-2,.2085429E-4',
      '1 52585U 22051BB  26359.18578403  .00163077  20854-4  52126-3 0  9992',
      '2 52585  53.1528 229.5139 0001470 171.9526 188.1525 15.90791288255782',
    ],
    [
      'GLOBALSTAR M083,2011-033A,2026-12-24T09:45:38.956896,12.62270981,.00013462,51.9835,153.2291,94.2197,286.4881,0,U,37739,999,71697,-.61047223E-4,-.115E-5,0',
      '1 37739U 11033A   26358.40670089 -.00000115  00000+0 -61047-4 0  9995',
      '2 37739  51.9835 153.2291 0001346  94.2197 286.4881 12.62270981716976',
    ],
    [
      'LES-5,1967-066E,2026-12-24T18:59:43.816704,1.09424984,.00554455,3.0645,91.0893,219.7745,235.1615,0,U,2866,999,13312,0,-.4E-6,0',
      '1 02866U 67066E   26358.79147936 -.00000040  00000+0  00000+0 0  9990',
      '2 02866   3.0645  91.0893 0055445 219.7745 235.1615  1.09424984133124',
    ],
  ])('writes the same lines as CelesTrak: %s', (row, line1, line2) => {
    const [omm] = parseOmmCsv(`${HEADER}\r\n${row}\r\n`);
    expect(ommToTle(omm)).toMatchObject({ name: row.split(',')[0], line1, line2 });
  });

  it('handles six-digit numbers, tiny values and the last moment of a year', () => {
    const [omm] = parseOmmCsv(`${HEADER}\nSARAMAGO,2026-067CY,2026-12-31T23:59:59.999999,15.22942502,.00094411,97.4849,316.2188,63.3280,296.8922,0,U,100000,999,4074,-.24031487E-3,-.5576E-4,.123E-12`);
    const { noradId, line1, line2 } = ommToTle(omm)!;
    expect(noradId).toBe(100000);
    expect(line1).toMatch(/^1 A0000U 26067CY {2}26365\.99999999 -\.00005576 {2}00012-9 -24031-3 0 {2}999\d$/);
    expect(line2).toMatch(/^2 A0000 {2}97\.4849 316\.2188 0009441 {2}63\.3280 296\.8922 15\.22942502 4074\d$/);
    const { position } = propagate(twoline2satrec(line1, line2), new Date('2027-01-01T00:10:00Z'));
    const { x, y, z } = position as EciVec3<number>;
    expect(Math.hypot(x, y, z)).toBeGreaterThan(6700);
    expect(Math.hypot(x, y, z)).toBeLessThan(7000);
  });

  it('skips numbers that do not fit and rejects replies that are not orbit data', () => {
    expect(ommToTle({ NORAD_CAT_ID: '799500001' })).toBeNull();
    expect(() => parseOmmCsv('GP data has not updated since your last successful download')).toThrow('Not orbit data');
    expect(() => parseOmmCsv('')).toThrow();
  });
});
