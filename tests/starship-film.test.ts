import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOOSTER_ENGINES, litEngines, SHIP_ENGINES } from '@/components/starship/vehicles';
import { Dice } from '@/lib/dice';
import { SIDE } from '@/lib/sites/terrain';
import { CAPTIONS, missionClock, stillAt } from '@/lib/starship/captions';
import { Director, newLook, type CameraChoice, type Shot } from '@/lib/starship/director';
import { chapterAt, CHAPTERS, FILM_SECONDS, lightAt, momentAt, TAKES } from '@/lib/starship/film';
import { Flight, type FlightData } from '@/lib/starship/flight';
import { SILENCE } from '@/lib/starship/flight-sound';
import { heightAt } from '@/lib/starship/globe';
import { boomReachesPad, loudnessAt } from '@/lib/starship/loudness';
import { flapsAt, plasmaAt, satelliteAge } from '@/lib/starship/motions';
import { padAt } from '@/lib/starship/pad';
import { newFlightPlayer } from '@/lib/starship/player';
import { calmSea } from '@/lib/starship/sea';
import { cutAt, CUTS, dealTelling, MOMENTS, readings, SHORT_FILM_SECONDS } from '@/lib/starship/souvenir';

const data = JSON.parse(readFileSync('public/data/starship-flight-16.json', 'utf8')) as FlightData;
const flight = new Flight(data);
const director = new Director(flight);
const { times } = data;
const [WIDE, PHONE] = [16 / 9, 390 / 844];
const everySecond = Array.from({ length: Math.floor(FILM_SECONDS) }, (_, k) => k + 0.5);

/** Metres from a point to the hull of a stage. */
function clearance(point: THREE.Vector3, { base, axis }: Shot['booster'], length: number): number {
  const along = THREE.MathUtils.clamp(point.clone().sub(base).dot(axis), 0, length);
  return point.distanceTo(base.clone().addScaledVector(axis, along)) - 4.5;
}

describe('the running order', () => {
  it('tells the flight from the tanks being full to the catch of the ship, never backwards', () => {
    const missions = everySecond.map(time => momentAt(time).mission);
    expect(missions[0]).toBeLessThan(-20);
    expect(missions.at(-1)).toBeGreaterThan(times.shipCatch);
    missions.slice(1).forEach((mission, k) => expect(mission).toBeGreaterThan(missions[k]));
  });

  it('shows every event at its published time', () => {
    const shown = (mission: number) => TAKES.some(({ from, seconds, rate }) => mission >= from && mission <= from + seconds * rate);
    for (const event of ['waterOn', 'engineStart', 'liftoff', 'maxQ', 'meco', 'hotStaging', 'boostbackStart', 'boosterLandingBurn', 'boosterCatch', 'seco', 'insertionStart', 'deorbitStart', 'shipLandingBurn', 'shipCatch'] as const) {
      expect(shown(times[event]), event).toBe(true);
    }
  });

  it('hides each gap in time behind black', () => {
    for (const { start, isJump } of TAKES.slice(1)) {
      if (isJump) expect(Math.max(lightAt(start - 1e-6), lightAt(start)), `${start}`).toBeLessThan(0.01);
      else expect(Math.min(lightAt(start - 1e-6), lightAt(start))).toBe(1);
    }
  });

  it('has its chapters in order', () => {
    CHAPTERS.slice(1).forEach(({ from }, k) => expect(from).toBeGreaterThan(CHAPTERS[k].from));
    expect(chapterAt(0).id).toBe('launch');
    expect(chapterAt(FILM_SECONDS).id).toBe('ship-catch');
  });

  it('gives people time to read', () => {
    for (const { from, to, title, text } of CAPTIONS) expect((to - from) * 25, title).toBeGreaterThan(title.length + text.length);
  });

  it('stands still within a take for those who want no movement', () => {
    for (const { start, seconds } of TAKES) expect(stillAt(start + 0.1)).toBe(stillAt(start + seconds - 0.1));
  });

  it('writes the clock as in a control room', () => {
    expect([-17, -0.2, 0, 140, 81_129].map(missionClock)).toEqual(['T− 00:00:17', 'T− 00:00:01', 'T+ 00:00:00', 'T+ 00:02:20', 'T+ 22:32:09']);
  });
});

describe('the cameras', () => {
  const choices: CameraChoice[] = ['director', 'chase', 'onboard', 'tower'];

  it.each(choices)('%s: stays above the ground and outside the rocket, and looks at it', choice => {
    for (const aspect of [WIDE, PHONE]) {
      for (const time of everySecond) {
        const shot = director.at(time, aspect, choice);
        const where = `${choice} at ${time} s (${shot.take.id})`;
        expect([...shot.eye.toArray(), ...shot.turn.toArray(), shot.fov].every(Number.isFinite), where).toBe(true);
        expect(heightAt(shot.eye), where).toBeGreaterThan(1.5);
        if (shot.mission < times.boosterCatch + 60) expect(clearance(shot.eye, shot.booster, 72.3), where).toBeGreaterThan(0.2);
        expect(clearance(shot.eye, shot.ship, 45), where).toBeGreaterThan(0.2);
        expect(shot.fov).toBeGreaterThan(1);
        expect(shot.fov).toBeLessThanOrEqual(100);
      }
    }
  });

  it('do not jump within a take', () => {
    for (const { start, seconds, id, rate } of TAKES) {
      for (let time = start; time < start + seconds - 0.05; time += 0.25) {
        const [a, b] = [director.at(time, WIDE).turn, director.at(time + 0.04, WIDE).turn];
        expect(THREE.MathUtils.radToDeg(a.angleTo(b)), `${id} at ${time.toFixed(2)} s, ${rate} times as fast`).toBeLessThan(4);
      }
    }
  });

  it('keep looking at the same thing when a visitor turns them', () => {
    const shot = director.at(20, WIDE, 'chase', { yaw: 1.2, pitch: 0.4, zoom: 1.5 });
    const straight = director.at(20, WIDE, 'chase', newLook());
    expect(shot.target.distanceTo(straight.target)).toBeLessThan(0.01);
    expect(shot.eye.distanceTo(shot.target)).toBeCloseTo(straight.eye.distanceTo(straight.target) / 1.5, 0);
  });

  it('make room for the words at the end, on wide screens only', () => {
    const offCentre = (aspect: number) => {
      const { eye, target, turn } = director.at(FILM_SECONDS, aspect);
      return target.clone().sub(eye).applyQuaternion(turn.clone().invert()).normalize().x;
    };
    expect(offCentre(WIDE)).toBeGreaterThan(0.15);
    expect(Math.abs(offCentre(PHONE))).toBeLessThan(0.001);
  });
});

describe('what moves', () => {
  it('lights as many engines as burn, and spreads them evenly', () => {
    for (const rings of [BOOSTER_ENGINES, SHIP_ENGINES]) {
      const all = rings.reduce((sum, { count }) => sum + count, 0);
      for (let burning = 0; burning <= all; burning++) expect(litEngines(rings, burning).filter(Boolean)).toHaveLength(burning);
    }
    expect(litEngines(BOOSTER_ENGINES, 5).slice(0, 13).map(Number).join('')).toBe('1111000010000');
  });

  it('has the arms closed at both catches and open just before', () => {
    const at = (time: number) => padAt(time, times, { grip: 0, lowered: 0, hose: 0 });
    for (const caught of [times.boosterCatch, times.shipCatch]) {
      expect(at(caught).grip).toBe(1);
      expect(at(caught - 6).grip).toBe(0);
    }
    expect([at(-5).hose, at(5).hose]).toEqual([0, 1]);
  });

  it('keeps flaps within their hinges and the glow within the entry', () => {
    for (let time = times.deorbitStart; time < times.shipCatch + 20; time += 5) {
      const { forward, aft } = flapsAt(time, times, { forward: 0, aft: 0 });
      expect(Math.min(forward, aft)).toBeGreaterThanOrEqual(0);
      expect(Math.max(forward, aft)).toBeLessThanOrEqual(1);
    }
    expect([plasmaAt(times.entry, times), plasmaAt(times.subsonic, times)]).toEqual([0, 0]);
    expect(plasmaAt(times.entry + 750, times)).toBe(1);
  });

  it('lets 24 satellites go, one after the other', () => {
    const outside = (time: number) => Array.from({ length: data.satellites }, (_, k) => satelliteAge(k, data.satellites, time, times)).filter(age => age > 0).length;
    expect([outside(times.deployStart - 1), outside(times.deployEnd)]).toEqual([0, 24]);
  });
});

describe('the sound', () => {
  const at = (time: number, choice: CameraChoice = 'director') => {
    const shot = director.at(time, WIDE, choice);
    return loudnessAt(shot, flight, plasmaAt(shot.mission, times), { ...SILENCE });
  };
  const during = (id: string, share = 0.5) => { const take = TAKES.find(take => take.id === id)!; return take.start + take.seconds * share; };

  it('is loud at liftoff, and there is hardly any where there is no air', () => {
    expect(at(during('stack')).engines).toBe(0);
    expect(at(during('past-the-tower')).engines).toBeGreaterThan(0.5);
    const { engines, crackle } = at(during('insertion'));
    expect(engines).toBeLessThan(0.2);
    expect(crackle).toBeLessThan(0.02);
  });

  it('never leaves its range', () => {
    for (const time of everySecond) for (const value of Object.values(at(time))) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1.01);
    }
  });

  it('brings the bang of the booster to the pad shortly before the booster itself', () => {
    const boom = boomReachesPad(flight, 'booster', times.boosterLandingBurn - 60, times.boosterCatch)!;
    expect(boom).toBeGreaterThan(times.boosterLandingBurn - 30);
    expect(boom).toBeLessThan(times.boosterCatch);
  });
});

describe('the clock of the film', () => {
  it('knows that it has jumped until the place is there', () => {
    const player = newFlightPlayer();
    player.readyUntil = 10;
    player.play();
    player.seek(100);
    player.advance(1 / 60);
    expect([player.isLanding, player.time]).toEqual([true, 100]);
    player.readyUntil = 110;
    player.advance(1 / 60);
    expect(player.isLanding).toBe(false);
    expect(player.time).toBeGreaterThan(100);
  });
});

describe('pictures and the short film', () => {
  const CATCHES = [['catch', times.boosterCatch], ['home', times.shipCatch]] as const;

  it('come from moments of the film, with words that fit', () => {
    for (const { id, time, titles, lines } of MOMENTS) {
      expect(lightAt(time), id).toBe(1);
      for (const [hook, word] of titles) expect(hook.length + word.length, id).toBeLessThan(48);
      for (const line of lines) expect(line.length, line).toBeLessThan(56);
    }
  });

  it('never leave a cut into the black between two takes', () => {
    for (let seconds = 0; seconds < SHORT_FILM_SECONDS; seconds += 1 / 30) expect(lightAt(cutAt(seconds).time), `${seconds}`).toBe(1);
    expect(CUTS.every(({ moment }) => MOMENTS.some(({ id }) => id === moment))).toBe(true);
  });

  it('says "Caught" only once it is caught', () => {
    for (const { id, time, titles } of MOMENTS) {
      if (!titles.some(([, word]) => ['Caught', 'Home'].includes(word))) continue;
      expect(momentAt(time).mission, id).toBeGreaterThanOrEqual(id === 'home' ? times.shipCatch : times.boosterCatch);
    }
  });

  it.each(CATCHES)('show the %s itself', (id, caught) => {
    const { from, seconds } = CUTS.find(({ moment }) => moment === id)!;
    expect(momentAt(from).mission).toBeLessThan(caught - 1);
    expect(momentAt(from + seconds).mission).toBeGreaterThan(caught + 0.5);
  });

  it('is as long as its sound', () => {
    expect(SHORT_FILM_SECONDS).toBeCloseTo(20, 5);
  });

  it('print what the display shows', () => {
    const staging = MOMENTS.find(({ id }) => id === 'staging')!;
    expect(readings(director.at(staging.time, WIDE))).toMatch(/^T\+ 00:02:2\d {3}\d\d\.\d km up {3}6,0\d0 km\/h$/);
    expect(readings(director.at(0, WIDE))).toBe('T− 00:00:24');
    const telling = dealTelling(staging, new Dice(7));
    expect(staging.titles).toContainEqual([telling.hook, telling.word]);
  });
});

describe('the sea off the coast', () => {
  let far: Float32Array;
  beforeAll(() => {
    far = new Float32Array(SIDE * SIDE);
    far[5 * SIDE + 5] = 1.1; // a ship
    far[20 * SIDE + 20] = 6; // a rock
    for (let k = 0; k < 9; k++) far[(40 + Math.floor(k / 3)) * SIDE + 40 + (k % 3)] = 1; // a sandbank
    calmSea({ far, notes: { base: 0 } as never });
  });
  it('loses lone bumps, and keeps land', () => {
    expect(far[5 * SIDE + 5]).toBeCloseTo(0, 6);
    expect(far[20 * SIDE + 20]).toBe(6);
    expect(far[41 * SIDE + 41]).toBe(1);
  });
});
