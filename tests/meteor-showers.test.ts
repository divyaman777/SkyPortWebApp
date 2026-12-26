import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/lib/frames';
import {
  activeShowers, bestNight, isActive, METEOR_SHOWERS, nextMajorShowers, nextPeak, radiantFrom, radiantOn, type MeteorShower,
} from '@/lib/meteor-showers';
import { getBody } from '@/lib/solar/bodies';

const shower = (id: string): MeteorShower => METEOR_SHOWERS.find(s => s.id === id)!;
const hoursBetween = (a: Date, b: string) => Math.abs(a.getTime() - new Date(b).getTime()) / 3_600_000;
const toVector = (ra: number, dec: number): Vec3 => {
  const [a, d] = [ra * Astronomy.DEG2RAD, dec * Astronomy.DEG2RAD];
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
const degreesApart = (a: Vec3, b: Vec3) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * Astronomy.RAD2DEG;

const BERLIN = { lat: 52.5, lon: 13.4 } as Parameters<typeof bestNight>[1];
const SYDNEY = { lat: -33.9, lon: 151.2 } as Parameters<typeof bestNight>[1];

describe('the peaks', () => {
  // Times printed in the text of the International Meteor Organization's 2027 calendar
  it.each([
    ['QUA', '2027-01-04T03:25Z'], ['PER', '2027-08-13T09:00Z'], ['AUR', '2027-09-01T15:30Z'], ['OCT', '2027-10-06T11:00Z'],
    ['DRA', '2027-10-09T07:00Z'], ['GEM', '2027-12-14T20:00Z'], ['URS', '2027-12-23T04:00Z'],
  ])('%s is within two hours of the calendar', (id, published) => {
    expect(hoursBetween(nextPeak(shower(id), new Date('2027-01-01T00:00Z')), published)).toBeLessThan(2);
  });

  it('moves on to next year once a peak has passed', () => {
    const peak = nextPeak(shower('GEM'), new Date('2027-12-15T12:00Z'));
    expect(peak.toISOString()).toMatch(/^2028-12-1[34]/);
  });

  it('never returns a peak from the past, whatever the day', () => {
    for (let day = 0; day < 366; day += 7) {
      const after = new Date(Date.UTC(2026, 11, 26 + day));
      for (const each of METEOR_SHOWERS) {
        const wait = (nextPeak(each, after).getTime() - after.getTime()) / 86_400_000;
        expect(wait).toBeGreaterThanOrEqual(0);
        expect(wait).toBeLessThan(367);
      }
    }
  });

  it('lists the strong ones in order', () => {
    const next = nextMajorShowers(new Date('2026-12-26T12:00Z'), 3);
    expect(next.map(({ shower: { id } }) => id)).toEqual(['QUA', 'LYR', 'ETA']);
  });
});

describe('active showers', () => {
  it('spans the turn of the year', () => {
    expect(isActive(shower('QUA'), new Date('2026-12-30T00:00Z'))).toBe(true);
    expect(isActive(shower('QUA'), new Date('2027-01-05T00:00Z'))).toBe(true);
    expect(isActive(shower('QUA'), new Date('2027-01-13T00:00Z'))).toBe(false);
  });

  it('has the strongest first', () => {
    expect(activeShowers(new Date('2027-08-12T00:00Z'))[0].id).toBe('PER');
  });
});

describe('radiants', () => {
  it('matches the published position on every night of the table', () => {
    for (const each of METEOR_SHOWERS) {
      for (const [month, day, ra, dec] of each.nightly) {
        const night = new Date(Date.UTC(2027, month - 1, day, 0, 0, 1));
        expect(degreesApart(radiantOn(each, night), toVector(ra, dec)), `${each.id} ${month}/${day}`).toBeLessThan(0.1);
      }
    }
  });

  // The calendar's two tables differ by 4.6 degrees for the weak Kappa Cygnids, and by less for all others
  it('agrees with the separately published position at the peak', () => {
    for (const each of METEOR_SHOWERS) {
      const peak = nextPeak(each, new Date('2027-01-01T00:00Z'));
      expect(degreesApart(radiantOn(each, peak), toVector(...each.radiant)), each.id).toBeLessThan(5);
    }
  });

  it('never jumps from one night to the next while a shower is active', () => {
    for (let day = 0; day < 365; day++) {
      const [tonight, tomorrow] = [new Date(Date.UTC(2027, 0, 1 + day)), new Date(Date.UTC(2027, 0, 2 + day))];
      for (const each of METEOR_SHOWERS.filter(s => isActive(s, tonight) && isActive(s, tomorrow))) {
        expect(degreesApart(radiantOn(each, tonight), radiantOn(each, tomorrow)), `${each.id} day ${day}`).toBeLessThan(3);
      }
    }
  });

  it('never sets where it is circumpolar', () => {
    for (let hour = 0; hour < 24; hour++) {
      const { elevation } = radiantFrom(shower('URS'), BERLIN, new Date(Date.UTC(2026, 11, 22, hour)));
      expect(elevation).toBeGreaterThan(35);
    }
  });
});

describe('the best night', () => {
  it('has the Geminids nearly overhead in Europe after midnight', () => {
    const night = bestNight(shower('GEM'), BERLIN, nextPeak(shower('GEM'), new Date('2027-12-01T00:00Z')))!;
    expect(night.elevation).toBeGreaterThan(65);
    expect(night.hourlyRate).toBeGreaterThan(130);
    expect(night.hourlyRate).toBeLessThanOrEqual(150);
  });

  it('is nothing where the radiant never rises', () => {
    expect(bestNight(shower('URS'), SYDNEY, nextPeak(shower('URS'), new Date('2027-12-01T00:00Z')))).toBeNull();
  });
});

describe('the table', () => {
  it('only links to bodies of the solar system view', () => {
    for (const { parentId } of METEOR_SHOWERS.filter(s => s.parentId)) expect(getBody(parentId!)).toBeTruthy();
  });

  it('has plausible values', () => {
    for (const { id, speedKmS, populationIndex } of METEOR_SHOWERS) {
      expect(speedKmS, id).toBeGreaterThanOrEqual(11); // no slower than Earth's own pull makes them
      expect(speedKmS, id).toBeLessThanOrEqual(72);
      expect(populationIndex, id).toBeGreaterThanOrEqual(2);
      expect(populationIndex, id).toBeLessThanOrEqual(3);
    }
  });
});
