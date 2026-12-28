import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Flight, type FlightData, type Stage } from '@/lib/starship/flight';

const data = JSON.parse(readFileSync('public/data/starship-flight-16.json', 'utf8')) as FlightData;
const flight = new Flight(data);
const { times } = data;
const heightKm = (stage: Stage, time: number) => flight.heightOf(flight.stateOf(stage, time).base) / 1000;
const speedKmh = (stage: Stage, time: number) => flight.stateOf(stage, time).speed.length() * 3.6;
const tilesFace = (stage: Stage, time: number) => {
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(flight.stateOf(stage, time).turn);
  return (THREE.MathUtils.radToDeg(Math.atan2(side.x, -side.z)) + 360) % 360;
};
const clock = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;

describe('Starship Flight 16', () => {
  it('keeps the times that SpaceX published', () => {
    expect(times).toMatchObject({
      waterOn: -17, engineStart: -3, maxQ: 58, meco: clock(0, 2, 18), hotStaging: clock(0, 2, 20), boostbackStart: clock(0, 2, 25), boostbackEnd: clock(0, 3, 2),
      boosterLandingBurn: clock(0, 6, 4), boosterCatch: clock(0, 6, 29), seco: clock(0, 8, 8), insertionStart: clock(0, 25, 56), deployStart: clock(0, 34, 47),
      deployEnd: clock(1, 15, 10), deorbitStart: clock(21, 35, 27), entry: clock(22, 10, 1), shipLandingBurn: clock(22, 31, 51), shipCatch: clock(22, 32, 9),
    });
  });

  it('stands on the launch mount until liftoff', () => {
    const { base, speed, engines, axis } = flight.stateOf('booster', -10);
    expect(base.distanceTo(new THREE.Vector3(0, 11.6, 0))).toBeLessThan(0.05);
    expect([speed.length(), engines]).toEqual([0, 0]);
    expect(axis.y).toBeCloseTo(1, 6);
    expect(flight.stateOf('ship', -10).base.y).toBeCloseTo(11.6 + 72.3, 1);
    expect(flight.stateOf('booster', 2).base.y).toBeGreaterThan(14);
  });

  it('separates between 55 and 65 km, as fast as such a rocket can be', () => {
    expect(heightKm('booster', times.hotStaging)).toBeGreaterThan(55);
    expect(heightKm('booster', times.hotStaging)).toBeLessThan(65);
    expect(speedKmh('booster', times.hotStaging)).toBeGreaterThan(5000);
    const [booster, ship] = (['booster', 'ship'] as const).map(stage => flight.stateOf(stage, times.hotStaging + 0.001).base);
    // SkyPort's round Earth is a thousandth smaller than the true one there
    expect(Math.abs(booster.distanceTo(ship) - 72.3)).toBeLessThan(0.1);
  });

  it('lets the ship get clear before the booster has turned across its way', () => {
    const moments = Array.from({ length: 21 }, (_, k) => times.hotStaging + 0.5 + k * 0.5);
    const along = (stage: 'booster' | 'ship', time: number, length: number) => {
      const { base, axis } = flight.stateOf(stage, time);
      return Array.from({ length: 30 }, (_, k) => base.clone().addScaledVector(axis, (length * k) / 29));
    };
    let widest = 0;
    for (const time of moments) {
      const gap = Math.min(...along('booster', time, 72.3).flatMap(a => along('ship', time, 52.1).map(b => a.distanceTo(b))));
      expect(gap, `${time} s`).toBeGreaterThanOrEqual(Math.min(widest, 40) - 0.1);
      widest = Math.max(widest, gap);
    }
    expect(widest).toBeGreaterThan(300);
  });

  it('is where the broadcast showed the booster after its burn home', () => {
    expect(heightKm('booster', 182)).toBeCloseTo(86, 0);
    expect(Math.abs(speedKmh('booster', 182) - 2100)).toBeLessThan(150);
  });

  it.each([['booster', times.boosterCatch, 40], ['ship', times.shipCatch, 68]] as const)('hangs the %s upright and at rest between the arms', (stage, time, height) => {
    const { base, axis } = flight.stateOf(stage, time);
    expect(Math.hypot(base.x, base.z)).toBeLessThan(0.3);
    expect(Math.abs(base.y - height)).toBeLessThan(0.3);
    expect(axis.y).toBeGreaterThan(0.999);
    expect(flight.stateOf(stage, time - 0.1).speed.length()).toBeLessThan(1.5);
    expect(Math.abs(tilesFace(stage, time) - 161.4)).toBeLessThan(1.5);
  });

  it('flies in the published orbit', () => {
    for (let time = times.insertionEnd; time < times.deorbitStart; time += 600) {
      expect(heightKm('ship', time)).toBeGreaterThan(255);
      expect(heightKm('ship', time)).toBeLessThan(295);
    }
  });

  it('comes back through the air on time', () => {
    expect(heightKm('ship', times.entry)).toBeCloseTo(100, 0);
    expect(speedKmh('ship', times.entry)).toBeGreaterThan(26_000);
    expect(speedKmh('ship', times.transonic)).toBeLessThan(1400);
    expect(speedKmh('ship', times.subsonic)).toBeLessThan(1000);
    expect(speedKmh('ship', times.shipLandingBurn)).toBeLessThan(330);
  });

  it('turns smoothly between the moments of its file', () => {
    // A turn that is halfway between two samples lies in the middle of them, however small it is
    const angle = (a: THREE.Quaternion, b: THREE.Quaternion) => 2 * Math.asin(Math.min(1, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z, a.w - b.w) / 2));
    for (const name of ['stack', 'booster', 'ship'] as const) {
      const { time } = data.tracks[name];
      const stage = name === 'stack' ? 'booster' : name;
      for (let i = 0; i + 1 < time.length; i++) {
        if (name === 'stack' ? time[i + 1] >= times.hotStaging : time[i] < times.hotStaging) continue;
        const [from, middle, to] = [time[i], (time[i] + time[i + 1]) / 2, time[i + 1]].map(t => flight.stateOf(stage, t).turn);
        const whole = angle(from, to);
        if (whole > 0.0008) expect(angle(from, middle) / whole, `${name} at ${time[i]} s`).toBeCloseTo(0.5, 1);
      }
    }
  });

  it('lies flat until the engines light, then swings upright', () => {
    expect(Math.abs(flight.stateOf('ship', times.shipLandingBurn).axis.y)).toBeLessThan(0.2);
    expect(flight.stateOf('ship', times.shipFlip + 5).axis.y).toBeGreaterThan(0.9);
  });

  it.each([['booster', 140, 389], ['booster', -5, 139], ['ship', 141, 488], ['ship', 80_000, 81_128]] as const)('moves the %s without jumps from %i to %i s', (stage, from, to) => {
    const step = 0.1;
    let [before, now] = [flight.stateOf(stage, from), flight.stateOf(stage, from)];
    for (let time = from + step; time < to; time += step) {
      flight.stateOf(stage, time, now);
      const expected = before.speed.clone().add(now.speed).multiplyScalar(step / 2);
      const moved = now.base.clone().sub(before.base);
      // The base of a turning rocket swings around the point that the path is for
      const swing = before.turn.angleTo(now.turn) * 31;
      expect(moved.distanceTo(expected)).toBeLessThan(0.6 + swing);
      expect(before.turn.angleTo(now.turn)).toBeLessThan(0.1);
      [before, now] = [now, before];
    }
  });

  it('lights the engines that SpaceX lights', () => {
    const count = (stage: Stage, time: number) => flight.stateOf(stage, time).engines;
    expect([-1, 30, 139, 150, 200, 366, 373, 385, 400].map(time => count('booster', time))).toEqual([33, 33, 5, 33, 0, 12, 5, 3, 0]);
    expect([100, 200, 500, times.insertionStart + 5, times.deorbitStart + 5, times.shipLandingBurn + 5, times.twoEngines + 1, times.oneEngine + 0.5, times.shipCatch + 1].map(time => count('ship', time))).toEqual([0, 6, 0, 1, 1, 3, 2, 1, 0]);
  });
});
