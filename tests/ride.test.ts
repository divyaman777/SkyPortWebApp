import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Dice } from '@/lib/dice';
import { formatDistance, lightTime } from '@/lib/distance-words';
import { captionAt, stillAt, writeCaptions, type RideFacts } from '@/lib/ride/captions';
import { curve, curveLog, ease } from '@/lib/ride/curves';
import { Director } from '@/lib/ride/director';
import { skyAboveEdge, whenSkyIsOpen } from '@/lib/ride/edge';
import { actAt, ACTS, cutFilm, FILM_SECONDS, SCENES, shortFilmAt, SHORT_FILM_SECONDS, startOf } from '@/lib/ride/film';
import { chooseTiles, latitudeOf, longitudeOf, tileKey, within, type Tile } from '@/lib/ride/ground-tiles';
import { dealMoment, MOMENTS } from '@/lib/ride/moments';
import { groundDistance, MEETING_TIME, planRide, sunHeight, type RideCity } from '@/lib/ride/plan';
import { RidePlayer } from '@/lib/ride/ride-player';
import { creditAt, dealWords, tellingAt, wordsStrength } from '@/lib/ride/souvenir';
import { computeSatellitePosition, getGMST, registerTLE } from '@/lib/satellite-engine';
import { EARTH_RADIUS_KM, MOON_RADIUS_KM } from '@/lib/space-scale';

const ISS = 25544;
const catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));
const orbit = (catalog.sats as string[][]).find(([, , line1]) => line1.startsWith(`1 ${ISS}`))!;
registerTLE(ISS, orbit[2], orbit[3]);
const NOW = new Date(catalog.generatedAt);
const stationAt = (date: Date) => computeSatellitePosition(ISS, date);

const city = (name: string, lat: number, lon: number): RideCity => ({ name, place: '', lat, lon, timeZone: 'Asia/Kolkata' });
const CITIES = [
  city('Pune', 18.52, 73.86), city('London', 51.51, -0.13), city('Sydney', -33.87, 151.21), city('Quito', -0.18, -78.47),
  city('Longyearbyen', 78.22, 15.65), city('Suva', -18.14, 178.44),
];
const rides = CITIES.map(home => ({ home, plan: planRide(home, NOW, stationAt)! }));
const directors = rides.flatMap(({ home, plan }) => [1.6, 0.46].map(aspect => ({ name: `${home.name} at ${aspect}`, director: new Director(plan, stationAt, aspect) })));

describe('the departure', () => {
  it('is in the days ahead, when the station really is that near', () => {
    for (const { home, plan } of rides) {
      expect(plan.departure.getTime()).toBeGreaterThanOrEqual(NOW.getTime());
      expect(plan.meeting.at.getTime() - NOW.getTime()).toBeLessThan(3.1 * 86_400_000);
      expect(plan.meeting.at.getTime() - plan.departure.getTime()).toBe(MEETING_TIME * 1000);
      const { latitude, longitude, altitude } = stationAt(plan.meeting.at)!;
      expect(groundDistance(home, { lat: latitude, lon: longitude })).toBeCloseTo(plan.meeting.awayKm, 3);
      expect(plan.meeting.altitudeKm).toBeCloseTo(altitude, -1);
    }
  });

  it('is in daylight wherever the Sun rises, though London may have to do with a low one in winter', () => {
    for (const { home, plan } of rides) {
      if (home.name !== 'Longyearbyen') expect(sunHeight(home.lat, home.lon, plan.departure), home.name).toBeGreaterThan(2);
    }
  });

  it('is unknown without an orbit', () => {
    expect(planRide(CITIES[0], NOW, () => null)).toBeNull();
  });
});

describe('the flight', () => {
  const STEP = 1 / 30;

  it('never jumps, spins or loses its way', () => {
    for (const { name, director } of directors) {
      let last = director.at(0);
      for (let time = STEP; time <= FILM_SECONDS; time += STEP) {
        const shot = director.at(time);
        const label = `${name}, second ${time.toFixed(2)}`;
        expect(Number.isFinite(shot.eye.length() + shot.fov + shot.turn.x + shot.turn.w), label).toBe(true);
        expect(THREE.MathUtils.radToDeg(shot.turn.angleTo(last.turn)) / STEP, `${label}: degrees a second`).toBeLessThan(200);
        expect(Math.abs(shot.fov - last.fov) / STEP, `${label}: zoom`).toBeLessThan(60);
        last = shot;
      }
    }
  });

  it('stays above the ground of the Earth and the Moon', () => {
    for (const { name, director } of directors) {
      for (let time = 0; time <= FILM_SECONDS; time += 0.1) {
        const { eye } = director.at(time);
        expect(eye.length() - EARTH_RADIUS_KM, `${name}, second ${time.toFixed(1)}`).toBeGreaterThan(1);
        expect(eye.distanceTo(director.stage.moon) - MOON_RADIUS_KM, `${name}, second ${time.toFixed(1)}`).toBeGreaterThan(5);
      }
    }
  });

  it('goes around the Earth, not through it, to a station that is met far away', () => {
    const london = CITIES[1];
    const farthest = Array.from({ length: 12 }, (_, day) => planRide(london, new Date(NOW.getTime() + day * 86_400_000), stationAt)!)
      .reduce((far, plan) => (plan.meeting.awayKm > far.meeting.awayKm ? plan : far));
    expect(farthest.meeting.awayKm).toBeGreaterThan(4000);
    const director = new Director(farthest, stationAt, 0.46);
    for (let time = 0; time <= startOf('station') + 6; time += 0.1) {
      expect(director.at(time).eye.length() - EARTH_RADIUS_KM, `second ${time.toFixed(1)}`).toBeGreaterThan(1);
    }
  });

  it('starts over the city and passes close to the station', () => {
    for (const { name, director } of directors) {
      expect(director.distanceFromHome(0), name).toBeLessThan(9);
      const { eye, station } = director.at(startOf('station') + 9);
      expect(eye.distanceTo(station!.centre), name).toBeLessThan(0.5);
    }
  });

  it('sees the Earth rise over the edge of the Moon', () => {
    /** Height of the Earth's middle over the Moon's horizon, in the Moon's own direction of "up". */
    const earthOverMoon = (director: Director, time: number): number => {
      const { eye } = director.at(time);
      const up = eye.clone().sub(director.stage.moon);
      const dip = Math.acos(MOON_RADIUS_KM / up.length());
      return THREE.MathUtils.radToDeg(Math.PI / 2 - up.angleTo(eye.clone().negate()) + dip);
    };
    for (const { name, director } of directors) {
      expect(earthOverMoon(director, startOf('moon') + 10), name).toBeLessThan(0);
      expect(earthOverMoon(director, startOf('saturn') - 0.8), name).toBeGreaterThan(0.5);
    }
  });
});

describe('the land below', () => {
  /** What GroundPainter asks for, on a tall phone screen. */
  function tilesAt(director: Director, time: number): Tile[] {
    const { eye, turn, fov, date } = director.at(time);
    const back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -getGMST(date));
    const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    return chooseTiles({
      eye: eye.clone().applyQuaternion(back),
      ahead: new THREE.Vector3(0, 0, -1).applyQuaternion(turn).applyQuaternion(back),
      halfAngle: Math.atan(half * Math.hypot(1, director.aspect)),
      sharpness: ((2 * half) / 1000) * 1.7,
    });
  }

  it('is there without gaps or doubles, in a number that a phone can hold', () => {
    for (const { name, director } of directors) {
      for (let time = 0; time < startOf('moon') + 1; time += 1) {
        const tiles = tilesAt(director, time);
        const keys = new Set(tiles.map(tileKey));
        expect(keys.size, name).toBe(tiles.length);
        for (const tile of tiles) {
          for (let zoom = tile.z - 1; zoom >= 0; zoom--) expect(keys.has(tileKey(within(tile, zoom).tile)), `${name}: ${tileKey(tile)} lies on another`).toBe(false);
        }
        expect(tiles.length, `${name}, second ${time}`).toBeGreaterThan(0);
        expect(tiles.length, `${name}, second ${time}`).toBeLessThan(140);
      }
    }
  });

  it('finds the part of a wider square that holds a small one', () => {
    const tile = { z: 9, x: 303, y: 170 };
    const { tile: wider, scale, left, top } = within(tile, 6);
    expect(wider).toEqual({ z: 6, x: 37, y: 21 });
    const size = 2 * Math.PI / 2 ** 6;
    expect(longitudeOf(wider.x, 6) + left * size).toBeCloseTo(longitudeOf(tile.x, 9), 12);
    expect(latitudeOf(wider.y + top, 6)).toBeCloseTo(latitudeOf(tile.y, 9), 12);
    expect(scale).toBe(1 / 8);
  });
});

describe('ways from one value to the next', () => {
  const keys = [[0, 5], [2, 9], [3, 9], [7, 1]] as const;

  it('go through every key and never past it', () => {
    for (const [time, value] of keys) expect(curve(keys, time)).toBeCloseTo(value, 9);
    for (let t = -1; t < 9; t += 0.05) {
      expect(curve(keys, t)).toBeLessThanOrEqual(9 + 1e-9);
      expect(curve(keys, t)).toBeGreaterThanOrEqual(1 - 1e-9);
    }
    expect(curveLog([[0, 1], [2, 1e8]], 1)).toBeCloseTo(1e4, 3);
  });

  it('start and end at rest', () => {
    expect(ease(1, 1, 3)).toBe(0);
    expect(ease(3, 1, 3)).toBe(1);
    expect(ease(1.001, 1, 3)).toBeLessThan(1e-8);
  });
});

/** Every way to cut the film: each take of each scene is in one of them. */
const FILMS = Array.from({ length: 60 }, (_, seed) => cutFilm(new Dice(seed)));

describe('the short film', () => {
  it('goes forward through the ride and ends with it, however it is cut', () => {
    expect(SHORT_FILM_SECONDS).toBeCloseTo(35, 9);
    for (const cuts of FILMS) {
      let last = -1;
      for (let seconds = 0; seconds <= SHORT_FILM_SECONDS; seconds += 1 / 30) {
        const { time, light } = shortFilmAt(cuts, seconds);
        expect(time).toBeGreaterThan(last);
        expect(time).toBeLessThanOrEqual(FILM_SECONDS);
        expect(light).toBeGreaterThanOrEqual(0);
        last = time;
      }
      expect(shortFilmAt(cuts, 0).light).toBe(1);
      expect(shortFilmAt(cuts, SHORT_FILM_SECONDS).light).toBe(1);
    }
  });

  it('is dark between two cuts', () => {
    let edge = 0;
    for (const cut of FILMS[0].slice(0, -1)) expect(shortFilmAt(FILMS[0], (edge += cut.seconds)).light).toBeLessThan(0.01);
  });

  it('shows the same acts in every take, because the music is written for them', () => {
    for (const { takes } of SCENES) {
      for (const { from, to } of takes) {
        expect(actAt(from).id).toBe(actAt(takes[0].from).id);
        expect(actAt(to).id).toBe(actAt(from).id);
      }
    }
  });

  it('is seldom the same for two people', () => {
    expect(new Set(FILMS.map(cuts => JSON.stringify(cuts))).size).toBeGreaterThan(50);
  });
});

describe('the pictures of the ride', () => {
  it('are of moments within it, in their order', () => {
    const times = MOMENTS.flatMap(moment => moment.times);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    for (const time of times) expect(time).toBeLessThan(FILM_SECONDS);
  });

  it('do not come again before all have been shown', () => {
    const shown = new Set<string>();
    const dice = new Dice(9);
    const ids = MOMENTS.map(() => dealMoment(shown, dice).id);
    expect(new Set(ids).size).toBe(MOMENTS.length);
    expect(dealMoment(shown, dice)).toBeDefined();
  });
});

describe('the edge of space', () => {
  const PORTRAIT = 0.5625;
  const from = MOMENTS.find(({ id }) => id === 'edge')!.times[0];

  it('fills the picture with Earth straight below, and with sky straight above', () => {
    const eye = new THREE.Vector3(0, EARTH_RADIUS_KM + 400, 0);
    const looking = (x: number) => ({ eye, fov: 50, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)) });
    expect(skyAboveEdge(looking(-Math.PI / 2), PORTRAIT)).toBe(0);
    expect(skyAboveEdge(looking(Math.PI / 2), PORTRAIT)).toBe(1);
  });

  it.each(rides)('leaves room for the word above $home.name, and still shows the Earth', ({ plan }) => {
    const director = new Director(plan, stationAt, PORTRAIT);
    for (const share of [0.29, 0.36]) {
      const time = whenSkyIsOpen(director, PORTRAIT, share, from);
      expect(actAt(time).id).toBe('launch');
      const sky = skyAboveEdge(director.at(time), PORTRAIT);
      expect(sky).toBeGreaterThanOrEqual(share);
      expect(sky).toBeLessThan(0.6);
    }
  });
});

describe('the words of the ride', () => {
  const facts: RideFacts = { plan: rides[0].plan, stationSpeedKmh: 27_600, moonKm: 384_400, saturnKm: 1.4e9, nebulaLightYears: 1270, cloudDay: new Date(2026, 11, 25) };
  const captions = writeCaptions(facts);

  it('come one after the other, each long enough to read', () => {
    captions.forEach(({ from, to, title, text }, k) => {
      expect(from, title).toBeGreaterThanOrEqual(captions[k - 1]?.to ?? 0);
      expect(to, title).toBeLessThanOrEqual(FILM_SECONDS);
      expect((`${title} ${text}`.split(' ').length / (to - from)), `${title}: words a second`).toBeLessThan(5);
    });
    expect(captionAt(captions, startOf('moon') + 12)?.title).toBe('Earthrise');
    expect(captionAt(captions, startOf('saturn'))).toBeNull();
  });

  it('have a still view for people who prefer no movement', () => {
    captions.forEach(caption => {
      const still = stillAt(captions, (caption.from + caption.to) / 2);
      expect(still, caption.title).toBeGreaterThanOrEqual(caption.from - 0.5);
      expect(still, caption.title).toBeLessThanOrEqual(caption.to + 1.5);
    });
  });

  it('give distances and light times as people say them', () => {
    expect([0.82, 5.24, 1238, 384_400, 5.5e7, 1.43e9, 1270 * 9.4607e12].map(formatDistance))
      .toEqual(['820 m', '5.2 km', '1,238 km', '384,400 km', '55 million km', '1.43 billion km', '1,270 light-years']);
    expect(lightTime(384_400)).toBe('1.3 seconds');
    expect(lightTime(1.4e9)).toBe('1 h 18 min');
  });

  it('go by the clocks of the city', () => {
    const { departure } = facts.plan;
    const minutes = departure.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', minute: '2-digit', hour: '2-digit' }).slice(-2);
    expect(captions[0].text).toMatch(new RegExp(`:${minutes}( [AP]M)? local time`));
  });

  it('on a picture name the city only if they may', () => {
    const titles = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const { hook, word } = tellingAt(dealWords(facts, 'Pune', new Dice(seed)), 3);
      titles.add(`${hook} ${word}`);
      expect(JSON.stringify(dealWords(facts, null, new Dice(seed)))).not.toContain('Pune');
    }
    expect(titles).toContain('Leaving Pune');
    expect(titles.size).toBeGreaterThan(1);
  });

  it('on a picture cover the whole ride, one after the other', () => {
    const tellings = dealWords(facts, 'Pune', new Dice(1));
    tellings.forEach(({ from, until }, k) => {
      expect(from).toBe(tellings[k - 1]?.until ?? 0);
      expect(until).toBeGreaterThan(from);
    });
    expect(tellingAt(tellings, FILM_SECONDS)).toBe(tellings.at(-1));
    expect(tellingAt(tellings, startOf('saturn') + 5).word).toBe('Saturn');
  });

  it('credit the photos of the land and the nebula, and the sound of Saturn', () => {
    expect(creditAt(5, false)).toContain('Copernicus');
    expect(creditAt(startOf('nebula') + 5, false)).toContain('ESO');
    expect(creditAt(startOf('saturn') + 5, true)).toContain('Iowa');
    expect(creditAt(startOf('saturn') + 5, false)).toBeNull();
    expect(creditAt(startOf('moon') + 5, true)).toBeNull();
  });

  it('fade in with every cut of the film, and stay at its end', () => {
    const tellings = dealWords(facts, 'Pune', new Dice(1));
    for (const cuts of FILMS) {
      expect(wordsStrength(tellings, cuts, 0)).toBe(0);
      expect(wordsStrength(tellings, cuts, SHORT_FILM_SECONDS)).toBe(1);
      let edge = 0;
      for (const cut of cuts.slice(0, -1)) expect(wordsStrength(tellings, cuts, (edge += cut.seconds))).toBeLessThan(0.01);
    }
  });

  it('can be read in the film for a second at least', () => {
    const tellings = dealWords(facts, 'Pune', new Dice(1));
    for (const cuts of FILMS) {
      const legible = new Map<string, number>();
      for (let seconds = 0; seconds < SHORT_FILM_SECONDS; seconds += 1 / 30) {
        const { from } = tellingAt(tellings, shortFilmAt(cuts, seconds).time);
        const key = String(from);
        legible.set(key, (legible.get(key) ?? 0) + (wordsStrength(tellings, cuts, seconds) > 0.8 ? 1 / 30 : 0));
      }
      expect(legible.size).toBe(tellings.length);
      for (const [from, seconds] of legible) expect(seconds, `told from ${from} on`).toBeGreaterThan(1);
    }
  });
});

describe('the clock of the ride', () => {
  const run = (player: RidePlayer, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) player.advance(0.05); };

  it('waits for what has not been downloaded, but not for ever', () => {
    const player = new RidePlayer();
    player.readyUntil = 4;
    player.play();
    run(player, 6);
    expect(player.time).toBeCloseTo(4, 0);
    expect(player.getState().isWaiting).toBe(true);
    run(player, 9);
    expect(player.time).toBeGreaterThan(5);
  });

  it('does not run on after a hiccup, stops at the end and can start again', () => {
    const player = new RidePlayer();
    player.readyUntil = Infinity;
    player.play();
    player.advance(30);
    expect(player.time).toBeLessThan(0.2);
    player.seek(FILM_SECONDS - 1);
    player.readyUntil = Infinity;
    run(player, 2);
    expect(player.getState()).toMatchObject({ isPlaying: false, isOver: true });
    player.play();
    expect(player.time).toBe(0);
    expect(player.getState()).toMatchObject({ isPlaying: true, isOver: false });
  });

  it('follows the music, even when a device draws only seven pictures a second', () => {
    const player = new RidePlayer();
    player.readyUntil = Infinity;
    player.play();
    const DELAY = 0.18; // of wireless headphones
    for (let now = 0; now < 30; now += 0.14) player.advance(0.14, Math.max(0, now + 0.14 - DELAY));
    expect(Math.abs(player.time - (30 - DELAY))).toBeLessThan(0.15);
  });

  it('never runs backwards to meet the music', () => {
    const player = new RidePlayer();
    player.readyUntil = Infinity;
    player.play();
    for (let k = 1, last = 0; k < 200; k++) {
      player.advance(1 / 60, Math.max(0, k / 60 - 0.4 + 0.02 * Math.sin(k)));
      expect(player.time).toBeGreaterThan(last);
      last = player.time;
    }
  });

  it('waits once for a good while in place of many short stops', () => {
    const player = new RidePlayer();
    player.readyUntil = 2;
    player.play();
    run(player, 3);
    player.readyUntil = 2.5; // a little has arrived
    run(player, 0.5);
    expect(player.getState().isWaiting).toBe(true);
    player.readyUntil = 3.5;
    run(player, 0.1);
    expect(player.getState().isWaiting).toBe(false);
  });

  it('keeps inside the ride when someone jumps', () => {
    const player = new RidePlayer();
    player.seek(-5);
    expect(player.time).toBe(0);
    player.seek(1000);
    expect(player.time).toBe(ACTS.at(-1)!.to);
  });
});
