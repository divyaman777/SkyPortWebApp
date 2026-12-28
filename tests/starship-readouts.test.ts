import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { airAt } from '@/lib/starship/atmosphere';
import { missionClock } from '@/lib/starship/captions';
import { TAKES } from '@/lib/starship/film';
import { Flight, type FlightData, type Stage } from '@/lib/starship/flight';
import { boardAt, countdownWords, eventsAround, heightWords, legAt, ROW_COUNT, roughWords } from '@/lib/starship/readout-words';
import { EMISSIVITY, NOSE_RADIUS, orbitOf, radiatingTemperature, raptorThrust, Readouts, stagnationHeat } from '@/lib/starship/readouts';
import { RAPTOR } from '../scripts/starship/facts.mjs';

const flight = new Flight(JSON.parse(readFileSync('public/data/starship-flight-16.json', 'utf8')) as FlightData);
const readouts = new Readouts(flight);
const { times } = flight.data;
const G0 = 9.80665;
const NOBODY_KNOWS = '—';

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, k) => from + k * step);

describe('The air', () => {
  // U.S. Standard Atmosphere 1976, tables by Public Domain Aeronautical Software: km, Pa, kg/m³, m/s
  it.each([
    [0, 101_325, 1.225, 340.29], [10, 26_500, 0.41351, 299.53], [20, 5_529.3, 0.08891, 295.07], [50, 79.779, 1.0269e-3, 329.8],
    [70, 5.2209, 8.2829e-5, 297.06], [80, 1.0525, 1.8458e-5, 282.54], [85, 0.44568, 8.2195e-6, 275.52],
  ])('is the standard one at %d km', (km, pressure, density, sound) => {
    const air = airAt(km * 1000);
    expect(air.pressure / pressure).toBeCloseTo(1, 3);
    expect(air.density / density).toBeCloseTo(1, 3);
    expect(air.sound! / sound).toBeCloseTo(1, 3);
  });

  it.each([[100, 5.6044e-7], [120, 2.2199e-8], [150, 2.0752e-9], [250, 6.0706e-11]])('follows the tables at %d km, where sound means nothing any more', (km, density) => {
    expect(airAt(km * 1000).density / density).toBeCloseTo(1, 3);
    expect(airAt(km * 1000).sound).toBeNull();
  });

  it('only gets thinner on the way up', () => {
    const densities = range(0, 320_000, 500).map(height => airAt(height).density);
    densities.slice(1).forEach((density, k) => expect(density).toBeLessThan(densities[k]));
  });
});

describe('Engines', () => {
  it('push as hard as published, and as the flight was computed', () => {
    expect((33 * raptorThrust(1, 101_325)) / 1e6).toBeCloseTo(80.9, 1);
    expect(raptorThrust(1, 0)).toBeCloseTo(RAPTOR.flow * RAPTOR.vacuumImpulse * G0, 0);
  });

  it('lose thrust to the air, but never pull', () => {
    expect(raptorThrust(0.5, 101_325)).toBeLessThan(raptorThrust(0.5, 50_000));
    expect(raptorThrust(0.01, 101_325)).toBe(0);
  });

  it('explain what is felt on board where there is no air', () => {
    for (const time of [200, 300, 400]) {
      const { thrust, mass, felt } = readouts.numbersOf('ship', time);
      expect(thrust / (mass! * 1000 * G0)).toBeCloseTo(felt, 1);
    }
  });
});

describe('On the pad', () => {
  it.each([['booster', -10], ['booster', times.boosterCatch + 1], ['ship', times.shipCatch + 1]] as const)('the %s stands still at %d s, with its own weight', (stage, time) => {
    const { speed, felt, distance, pathAngle, attack, thrust } = readouts.numbersOf(stage, time);
    expect({ speed, felt, pathAngle, attack, thrust }).toEqual({ speed: 0, felt: 1, pathAngle: null, attack: null, thrust: 0 });
    expect(distance).toBeLessThan(1);
  });

  it('is where the launch mount is', () => {
    const { lat, lon } = readouts.numbersOf('booster', -10);
    expect(lat).toBeCloseTo(flight.data.pad.lat, 5);
    expect(lon).toBeCloseTo(flight.data.pad.lon, 5);
  });
});

describe('On the way', () => {
  it('finds the greatest push of the air at the published Max Q', () => {
    const moments = range(1, 137, 0.5);
    const pushes = moments.map(time => readouts.numbersOf('booster', time).push);
    expect(Math.abs(moments[pushes.indexOf(Math.max(...pushes))] - times.maxQ)).toBeLessThanOrEqual(1);
  });

  it.each([['booster', -5, 380], ['ship', 141, 480], ['ship', 80_000, times.shipCatch]] as const)('agrees with the path of the %s', (stage, from, to) => {
    for (const time of range(from, to, 13.7)) {
      const film = flight.stateOf(stage as Stage, time).speed.length();
      expect(Math.abs(readouts.numbersOf(stage, time).speed - film)).toBeLessThan(0.0025 * film + 0.5);
    }
  });

  it('flies nose first upwards, and the ship comes home belly first', () => {
    expect(readouts.numbersOf('booster', 100).attack).toBeLessThan(1);
    expect(readouts.numbersOf('booster', 350).attack).toBeGreaterThan(160);
    expect(readouts.numbersOf('ship', 80_640).attack).toBeCloseTo(62, 0);
  });

  it('is at zero speed when the arms close', () => {
    expect(readouts.numbersOf('booster', times.boosterCatch - 0.1).speed).toBeLessThan(1);
    expect(readouts.numbersOf('ship', times.shipCatch - 0.1).speed).toBeLessThan(1.5);
  });
});

describe('Tanks', () => {
  it('hold what SpaceX published, 3.6 parts of oxygen to one of methane', () => {
    const [booster, ship] = [readouts.tanksAt('booster', -10)!, readouts.tanksAt('ship', -10)!];
    expect(booster.oxygen + booster.methane).toBeCloseTo(3650, 6);
    expect(ship.oxygen + ship.methane).toBeCloseTo(1600, 6);
    expect(booster.oxygen / booster.methane).toBeCloseTo(3.6, 6);
  });

  it.each([['booster', 0, times.boosterCatch], ['ship', 0, times.seco], ['ship', times.deorbitStart, times.shipCatch]] as const)('of the %s never fill up, and are not empty at the end', (stage, from, to) => {
    const left = range(from, to, (to - from) / 200).map(time => readouts.tanksAt(stage, time)!.methane);
    left.slice(1).forEach((tonnes, k) => expect(tonnes).toBeLessThanOrEqual(left[k] + 1e-9));
    expect(left.at(-1)).toBeGreaterThan(1);
  });

  it('are unknown while the ship is in orbit', () => {
    expect(readouts.tanksAt('ship', 5000)).toBeNull();
    expect(readouts.numbersOf('ship', 5000).mass).toBeNull();
  });
});

describe('The orbit', () => {
  it('is right for a circle that can be worked out by hand', () => {
    const radius = 7_000_000;
    const { perigee, apogee, inclination, period } = orbitOf(new THREE.Vector3(radius, 0, 0), new THREE.Vector3(0, Math.sqrt(3.986004418e14 / radius) * Math.cos(1), Math.sqrt(3.986004418e14 / radius) * Math.sin(1)));
    expect(perigee / 1000).toBeCloseTo(621.863, 2);
    expect(apogee / 1000).toBeCloseTo(621.863, 2);
    expect(THREE.MathUtils.degToRad(inclination)).toBeCloseTo(1, 9);
    expect(period).toBeCloseTo(5828.5, 0);
  });

  it('is close to the published 264 x 275 km at 30.5 degrees', () => {
    const { perigee, apogee, inclination, period } = readouts.orbitAt(20_000);
    expect(Math.abs(perigee / 1000 - 264)).toBeLessThan(5);
    expect(Math.abs(apogee / 1000 - 275)).toBeLessThan(10);
    expect(inclination).toBeCloseTo(30.5, 1);
    expect(period / 60).toBeCloseTo(90, 0);
  });

  it('would end in the sea without the second burn, and grows during it', () => {
    expect(readouts.orbitAt(times.insertionStart - 60).perigee).toBeLessThan(0);
    const during = range(times.insertionStart, times.insertionEnd, 2).map(time => readouts.orbitAt(time).perigee);
    during.slice(1).forEach((perigee, k) => expect(perigee).toBeGreaterThan(during[k]));
  });

  it('goes 14 times around the Earth, from the pad to the pad', () => {
    expect(readouts.tripsAt(0)).toBeCloseTo(0, 6);
    expect(readouts.tripsAt(times.shipCatch)).toBeCloseTo(14, 3);
  });

  it('knows day and night', () => {
    expect(readouts.sunlightAt('booster', 60)).toBe(1);
    expect(readouts.sunlightAt('ship', times.insertionStart)).toBe(0);
  });

  it('has no weight between two burns', () => {
    expect(readouts.numbersOf('ship', 30_000).felt).toBe(0);
    expect(readouts.numbersOf('ship', times.insertionStart + 10).felt).toBeGreaterThan(0.3);
  });
});

describe('Re-entry', () => {
  it('follows Sutton and Graves', () => {
    expect(stagnationHeat(NOSE_RADIUS, 1000)).toBeCloseTo(1.7415e5, 3);
    expect(stagnationHeat(1e-4, 7000) / stagnationHeat(1e-4, 3500)).toBeCloseTo(8, 9);
  });

  it('gives the temperature at which a surface radiates that heat', () => {
    const kelvins = radiatingTemperature(300_000);
    expect(EMISSIVITY * 5.670374e-8 * kelvins ** 4).toBeCloseTo(300_000, 3);
  });

  it('is hottest between 55 and 75 km, when the ship is still fast and the air already dense', () => {
    const numbers = range(times.entry, times.transonic, 5).map(time => readouts.numbersOf('ship', time));
    const hottest = numbers.reduce((most, next) => (next.heat > most.heat ? next : most));
    expect(hottest.height).toBeGreaterThan(55_000);
    expect(hottest.height).toBeLessThan(75_000);
    expect(hottest.glow - 273.15).toBeGreaterThan(1100);
    expect(hottest.glow - 273.15).toBeLessThan(1400);
  });
});

describe('Words on the display', () => {
  const rowsAt = (stage: Stage, time: number) => Object.fromEntries(boardAt(readouts, stage, time, [3, 10, 20]).rows.map(({ label, value, unit }) => [label, `${value} ${unit ?? ''}`.trim()]));

  it('always fills the same number of rows', () => {
    for (const { chapter, from, seconds, rate } of TAKES) {
      const stage = ['orbit', 're-entry', 'ship-catch'].includes(chapter) ? 'ship' : 'booster';
      for (const time of [from, from + seconds * rate]) {
        const { rows } = boardAt(readouts, stage, time, [3, 0, 0]);
        expect(rows).toHaveLength(ROW_COUNT);
        for (const { label, value } of rows) expect(value, `${label} at ${time}`).toMatch(/^[^a-z]*\d|^—$|^(Day|Night|Twilight)$/);
      }
    }
  });

  it('shows thrust, weight and rings at liftoff, and marks what is estimated', () => {
    expect(rowsAt('booster', 0.5)).toMatchObject({ Thrust: '81 MN', Mass: '≈ 5,740 t', 'Engines by ring': '3 + 10 + 20', Position: '26.00° N  97.16° W' });
    expect(boardAt(readouts, 'booster', 0.5, []).note).toMatch(/estimate/);
  });

  it('shows the orbit in space, and heat in the fire', () => {
    expect(rowsAt('ship', 30_000)).toMatchObject({ Perigee: '265 km', Apogee: '282 km', Inclination: '30.5 °', Period: '90.0 min', 'Felt acceleration': '0.00 g' });
    expect(rowsAt('ship', 30_000).Orbit).toMatch(/^\d of 14$/);
    expect(rowsAt('ship', 80_640)['Heat flux']).toMatch(/^≈ 3\d\d kW\/m²$/);
    expect(boardAt(readouts, 'ship', 80_640, []).note).toMatch(/Sutton–Graves.*4\.5 m/);
    expect(rowsAt('ship', 81_100)).not.toHaveProperty('Heat flux');
  });

  it('gives no Mach number where the standard has no speed of sound', () => {
    expect(rowsAt('ship', times.entry + 10)['Mach number']).toBe(NOBODY_KNOWS);
    expect(rowsAt('ship', 80_640)['Mach number']).toBe('20.2');
  });

  it('writes heights and estimates with no more digits than they deserve', () => {
    expect([12, 949, 62_140, 271_400].map(metres => Object.values(heightWords(metres)).join(' '))).toEqual(['12 m', '949 m', '62.1 km', '271 km']);
    expect([4388, 673.6, 42.71, -1].map(roughWords)).toEqual(['4,390', '674', '43', '0']);
  });
});

describe('Events', () => {
  it('shows the last one, the next with a countdown, and those after it', () => {
    expect(eventsAround(37.4, times, 4).map(({ name, state }) => [name, state])).toEqual([['Liftoff', 'done'], ['Max Q', 'next'], ['28 engines off', 'later'], ['Hot staging', 'later']]);
    expect(eventsAround(times.maxQ, times, 2).map(({ name, state }) => [name, state])).toEqual([['Max Q', 'done'], ['28 engines off', 'next']]);
  });

  it('begins and ends with full lists', () => {
    expect(eventsAround(-60, times, 5).map(({ state }) => state)).toEqual(['next', 'later', 'later', 'later', 'later']);
    expect(eventsAround(times.shipCatch + 1, times, 5).map(({ state }) => state)).toEqual(Array(5).fill('done'));
  });

  it('counts down in step with the clock', () => {
    expect(missionClock(37.4)).toBe('T+ 00:00:37');
    expect(countdownWords(times.maxQ - 37.4)).toBe('00:21');
    expect([0.2, 59.5, 70_535].map(countdownWords)).toEqual(['00:01', '01:00', '19:35:35']);
  });

  it('changes the scale of curve and map with the part of the flight', () => {
    expect([-20, times.seco, times.insertionStart, times.deorbitStart, times.entry, times.shipCatch].map(time => legAt(time, times))).toEqual(['ascent', 'ascent', 'orbit', 'orbit', 'entry', 'entry']);
  });
});
