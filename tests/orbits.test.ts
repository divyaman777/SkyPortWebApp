import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import {
  dot, eciToSceneAxes, j2000ToEci, length, moonAxes, moonPosition, sunlitFraction, sunPosition, type Vec3,
} from '@/lib/frames';
import {
  computeMoonPosition, forecastEclipse, getOrbitPath, getStateVector, predictNextPass, predictPasses, registerTLE,
} from '@/lib/satellite-engine';
import { computeAttitude, moonOrientation, sunTrackingAngle } from '@/lib/attitude';
import { interpolate } from '@/lib/jwst';
import horizons from './fixtures/horizons.json';

const ISS = 25544;
registerTLE(ISS, horizons.issTle[0], horizons.issTle[1]);

const readJson = (path: string) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8'));
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (v: Vec3) => v.map(c => c / length(v)) as Vec3;
const scene = (v: Vec3) => new THREE.Vector3(...eciToSceneAxes(v)).normalize();
const degrees = (rad: number) => (rad * 180) / Math.PI;

describe('positions against JPL Horizons', () => {
  it('places the ISS within 15 km', () => {
    for (const ref of horizons.issVectors) {
      const date = new Date(ref.utcMs);
      const state = getStateVector({ noradId: ISS }, date)!;
      expect(distance(state.r, j2000ToEci(ref.r as Vec3, date))).toBeLessThan(15);
    }
  });

  it('places the Moon within 50 km', () => {
    for (const ref of horizons.moonVectors) {
      const date = new Date(ref.utcMs);
      expect(distance(moonPosition(date), j2000ToEci(ref.r as Vec3, date))).toBeLessThan(50);
    }
  });

  it('interpolates JWST between samples to within 100 km', () => {
    const data = readJson('data/jwst-ephemeris.json');
    const everyOther = {
      ...data,
      stepMs: data.stepMs * 2,
      states: data.states.filter((_: unknown, i: number) => i % 2 === 0),
    };
    for (const i of [31, 151, 401]) {
      const { r } = interpolate(everyOther, data.startMs + i * data.stepMs)!;
      expect(distance(r, data.states[i].slice(0, 3))).toBeLessThan(100);
    }
  });
});

describe('light and shadow', () => {
  it('agrees with Horizons on when the ISS is in Earth\'s shadow', () => {
    const SUN_RADIUS_DEG = 0.271;
    let disagreements = 0;
    for (const ref of horizons.issEarthSun) {
      const date = new Date(ref.utcMs);
      const sunHidden = ref.sunEarthDeg < ref.earthDiameterDeg / 2 - SUN_RADIUS_DEG;
      const state = getStateVector({ noradId: ISS }, date)!;
      const lit = sunlitFraction(state.r, sunPosition(date));
      if (sunHidden !== lit < 0.02) disagreements++;
    }
    // One-minute samples, ~5 shadow edges: allow a few to land on an edge
    expect(disagreements).toBeLessThanOrEqual(3);
  });

  it('gives penumbra values between full light and umbra', () => {
    const sun: Vec3 = [149.6e6, 0, 0];
    expect(sunlitFraction([7000, 0, 0], sun)).toBe(1);
    expect(sunlitFraction([-7000, 0, 0], sun)).toBe(0);
    const edge = sunlitFraction([-7000, 6378, 0], sun);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(1);
  });

  it('matches the Moon\'s real phase', () => {
    for (const ref of horizons.moonDisc) {
      const date = new Date(ref.utcMs);
      const moon = moonPosition(date);
      const sun = sunPosition(date);
      const toSun = unit([sun[0] - moon[0], sun[1] - moon[1], sun[2] - moon[2]]);
      const toEarth = unit([-moon[0], -moon[1], -moon[2]]);
      expect(((1 + dot(toSun, toEarth)) / 2) * 100).toBeCloseTo(ref.litPercent, 0);
    }
  });

  it('forecasts the next sunrise or sunset within one orbit', () => {
    const start = new Date(horizons.issVectors[0].utcMs);
    const forecast = forecastEclipse({ noradId: ISS }, start)!;
    const minutes = (forecast.nextChange!.getTime() - start.getTime()) / 60000;
    expect(minutes).toBeGreaterThan(0);
    expect(minutes).toBeLessThan(93);
  });
});

describe('orientation', () => {
  it('shows Earth the Moon\'s near side, libration included', () => {
    for (const ref of horizons.moonDisc) {
      const date = new Date(ref.utcMs);
      const { pole, primeMeridian } = moonAxes(date);
      const toEarth = unit(moonPosition(date).map(c => -c) as Vec3);
      const east: Vec3 = [
        pole[1] * primeMeridian[2] - pole[2] * primeMeridian[1],
        pole[2] * primeMeridian[0] - pole[0] * primeMeridian[2],
        pole[0] * primeMeridian[1] - pole[1] * primeMeridian[0],
      ];
      const lon = degrees(Math.atan2(dot(toEarth, east), dot(toEarth, primeMeridian)));
      const expected = ref.subEarthLon > 180 ? ref.subEarthLon - 360 : ref.subEarthLon;
      expect(Math.abs(lon - expected)).toBeLessThan(0.3);
      expect(Math.abs(degrees(Math.asin(dot(toEarth, pole))) - ref.subEarthLat)).toBeLessThan(0.3);

      // The Moon texture's centre (0 deg longitude) sits on the mesh's +X
      const nearSide = new THREE.Vector3(1, 0, 0).applyQuaternion(moonOrientation(pole, primeMeridian, new THREE.Quaternion()));
      expect(degrees(nearSide.angleTo(scene(toEarth)))).toBeLessThan(11); // max libration
    }
  });

  it('keeps an Earth-pointing satellite nadir-down and flying forwards', () => {
    const date = new Date(horizons.issVectors[1].utcMs);
    const state = getStateVector({ noradId: ISS }, date)!;
    const q = computeAttitude('earth-pointing', state, scene(sunPosition(date)), date, new THREE.Quaternion());
    const nadir = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    expect(degrees(nadir.angleTo(scene(state.r).negate()))).toBeLessThan(0.01);
    expect(new THREE.Vector3(1, 0, 0).applyQuaternion(q).dot(scene(state.v))).toBeGreaterThan(0.999);
  });

  it('puts JWST\'s sunshield between the telescope and the Sun', () => {
    const date = new Date(horizons.issVectors[1].utcMs);
    const sun = scene(sunPosition(date));
    const q = computeAttitude('sun-shielded', { r: [1, 0, 0], v: [0, 1, 0] }, sun, date, new THREE.Quaternion());
    expect(degrees(new THREE.Vector3(0, -1, 0).applyQuaternion(q).angleTo(sun))).toBeLessThan(0.01);
    expect(degrees(new THREE.Vector3(1, 0, 0).applyQuaternion(q).angleTo(sun))).toBeCloseTo(90, 3);
  });

  it('turns solar arrays as far towards the Sun as each hinge allows', () => {
    const sun = new THREE.Vector3(0.6, -0.5, 0.62).normalize();
    for (const axis of ['x', 'z'] as const) {
      const hinge = axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      const facing = (angle: number) => new THREE.Vector3(0, 1, 0).applyAxisAngle(hinge, angle).dot(sun);
      const best = facing(sunTrackingAngle(axis, sun));
      for (let angle = 0; angle < 2 * Math.PI; angle += 0.1) {
        expect(best).toBeGreaterThanOrEqual(facing(angle) - 1e-9);
      }
    }
  });
});

describe('passes', () => {
  it('finds ISS passes in time order with a plausible length', () => {
    const passes = predictPasses(ISS, 51.5, -0.1, { from: new Date(horizons.issVectors[0].utcMs), minElevation: 10 });
    expect(passes.length).toBeGreaterThan(2);
    passes.forEach((pass, i) => {
      expect(pass.maxElevation).toBeGreaterThanOrEqual(10);
      expect(pass.duration).toBeGreaterThan(180);
      expect(pass.duration).toBeLessThan(720);
      if (i > 0) expect(pass.start.getTime()).toBeGreaterThan(passes[i - 1].end.getTime());
    });
  });

  it('only calls a pass visible when the Sun is down for the observer', () => {
    const from = new Date(horizons.issVectors[0].utcMs);
    for (const pass of predictPasses(ISS, 51.5, -0.1, { from, hours: 72 }).filter(p => p.firstSeen)) {
      const observer = new Astronomy.Observer(51.5, -0.1, 0);
      const equator = Astronomy.Equator(Astronomy.Body.Sun, pass.peak, observer, true, true);
      const { altitude } = Astronomy.Horizon(pass.peak, observer, equator.ra, equator.dec);
      expect(altitude).toBeLessThan(0);
    }
  });
});

describe('values shown in the panels', () => {
  const now = new Date(horizons.issVectors[0].utcMs);

  it('draws the orbit through where the satellite is now', () => {
    const path = getOrbitPath({ noradId: ISS }, now, 240);
    expect(distance(path[120], getStateVector({ noradId: ISS }, now)!.r)).toBeLessThan(1);
  });

  it('gives the same next pass as the pass list', () => {
    const [first] = predictPasses(ISS, 51.48, 0, { from: now, hours: 24, minElevation: 0 });
    const next = predictNextPass(ISS, 51.48, 0, now)!;
    expect(next.maxElevation).toBeGreaterThan(0);
    expect(next.start.getTime()).toBeGreaterThanOrEqual(first.start.getTime());
  });

  it('names the Moon phase at known dates', () => {
    // USNO: new Moon 2026-08-12 17:37 UTC, full Moon 2026-08-28 04:18 UTC
    const newMoon = computeMoonPosition(new Date('2026-08-12T17:37:00Z'));
    const fullMoon = computeMoonPosition(new Date('2026-08-28T04:18:00Z'));
    expect(newMoon.phase).toBe('New Moon');
    expect(newMoon.illumination).toBeLessThan(0.5);
    expect(fullMoon.phase).toBe('Full Moon');
    expect(Math.abs(fullMoon.phaseAngle - 180)).toBeLessThan(0.5);
  });
});
