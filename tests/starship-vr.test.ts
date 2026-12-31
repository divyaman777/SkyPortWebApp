import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Director } from '@/lib/starship/director';
import { FILM_SECONDS, momentAt } from '@/lib/starship/film';
import { Flight, type FlightData } from '@/lib/starship/flight';
import { heightAt, upAt } from '@/lib/starship/globe';
import { filmTimeAt, VR_CAPTIONS, VR_SCENES, VR_SECONDS, VrDirector, vrLightAt, vrSceneAt, type VrShot } from '@/lib/starship/vr-cut';
import { EYES_APART } from '@/lib/starship/vr-seats';
import { offView, OUT_OF_SIGHT } from '@/lib/vr/off-view';

const data = JSON.parse(readFileSync('public/data/starship-flight-16.json', 'utf8')) as FlightData;
const vr = new VrDirector(new Director(new Flight(data)));
const { times } = data;
const STRAIGHT_AHEAD = new THREE.Quaternion();
const at = (time: number): VrShot => vr.at(time, STRAIGHT_AHEAD, 90);
const everyHalfSecond = Array.from({ length: Math.floor(VR_SECONDS * 2) }, (_, k) => k / 2 + 0.01);
const sceneNamed = (name: string) => VR_SCENES.find(scene => scene.name === name)!;

const RADIUS = 4.5;
function clearance(point: THREE.Vector3, { base, axis }: VrShot['ship'], length: number): number {
  const along = THREE.MathUtils.clamp(point.clone().sub(base).dot(axis), 0, length);
  return point.distanceTo(base.clone().addScaledVector(axis, along)) - RADIUS;
}

describe('the order of the flight in VR', () => {
  it('follows one place after the other, for three to five minutes', () => {
    VR_SCENES.slice(1).forEach(({ start }, k) => expect(start).toBe(VR_SCENES[k].start + VR_SCENES[k].seconds));
    expect(VR_SECONDS).toBeGreaterThan(180);
    expect(VR_SECONDS).toBeLessThan(300);
    expect(vrSceneAt(VR_SECONDS)).toBe(VR_SCENES.at(-1));
  });

  it('never leaves out time while somebody stands in one place', () => {
    for (const { name, start, seconds, film, pace } of VR_SCENES) {
      expect(film + seconds * pace, name).toBeLessThanOrEqual(FILM_SECONDS + 1e-6);
      const { mission, take } = momentAt(film);
      for (let inside = 0; inside < seconds; inside += 0.25) {
        expect(momentAt(filmTimeAt(start + inside)).mission, `${name} ${inside}`).toBeCloseTo(mission + inside * pace * take.rate, 3);
      }
    }
  });

  it('shows the launch, the satellites and both catches', () => {
    const shown = (name: string): [number, number] => {
      const { start, seconds } = sceneNamed(name);
      return [at(start).mission, at(start + seconds - 0.01).mission];
    };
    const has = (name: string, event: number) => {
      const [from, to] = shown(name);
      expect(from, name).toBeLessThan(event);
      expect(to, name).toBeGreaterThan(event);
    };
    has('Launch', times.liftoff);
    has('Max Q', times.maxQ);
    has('Hot staging', times.hotStaging);
    has('Booster catch', times.boosterCatch);
    has('Ship catch', times.shipCatch);
    const [from, to] = shown('Starlink satellites');
    expect(from).toBeGreaterThan(times.deployStart);
    expect(to).toBeLessThan(times.deployEnd);
  });

  it('closes the eyes between two places', () => {
    for (const { start } of VR_SCENES) {
      expect(vrLightAt(start)).toBe(0);
      expect(vrLightAt(start - 1e-6)).toBeLessThan(0.001);
      expect(vrLightAt(start + 2)).toBe(1);
    }
  });

  it('gives time to read, and never speaks across a change of place', () => {
    VR_CAPTIONS.forEach(({ from, to, title, text }, k) => {
      expect((to - from) * 25, title).toBeGreaterThan(title.length + text.length);
      expect(vrSceneAt(from)).toBe(VR_SCENES[k]);
      expect(vrSceneAt(to)).toBe(VR_SCENES[k]);
    });
  });
});

describe('the seats', () => {
  it('never turn, and keep the horizon level', () => {
    for (const { name, start, seconds } of VR_SCENES) {
      const { front } = at(start).place;
      for (let inside = 0; inside < seconds; inside += 1) {
        const { place, eye } = at(start + inside);
        // Beside the ship it may follow the bend of the Earth, slower than an hour hand
        expect(place.front.angleTo(front), `${name} ${inside}`).toBeLessThan(name === 'Starlink satellites' ? 0.6 : 0.03);
        const top = new THREE.Vector3(0, 1, 0).applyQuaternion(place.front);
        expect(top.angleTo(upAt(eye)), `${name} ${inside}`).toBeLessThan(0.02);
      }
    }
  });

  it('are above the ground and outside of both hulls', () => {
    for (const time of everyHalfSecond) {
      const { eye, booster, ship, mission } = at(time);
      expect(heightAt(eye), `${time}`).toBeGreaterThan(20);
      if (mission < 40_000) expect(clearance(eye, booster, 72), `booster ${time}`).toBeGreaterThan(5);
      expect(clearance(eye, ship, 52), `ship ${time}`).toBeGreaterThan(3);
    }
  });

  it('begin with something to see: in front, or where the words send the eyes', () => {
    for (const { name, start } of VR_SCENES) {
      const { angle } = offView(at(start + 2));
      if (['From the tower', 'Booster catch', 'Ship catch', 'Starlink satellites'].includes(name)) continue; // look down, look up
      expect(angle, name).toBeLessThan(OUT_OF_SIGHT);
    }
  });

  it('have the eyes farther apart only where nothing is near', () => {
    for (const time of everyHalfSecond) {
      const { place, eye, target } = at(time);
      expect(place.apart).toBeGreaterThanOrEqual(EYES_APART);
      if (place.apart > EYES_APART) expect(place.apart / eye.distanceTo(target), `${time}`).toBeLessThan(1 / 200);
    }
  });

  it('let the head look around freely', () => {
    const left = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    const [ahead, aside] = [at(5), vr.at(5, left, 90)];
    expect(aside.eye.distanceTo(ahead.eye)).toBe(0);
    expect(aside.turn.angleTo(ahead.turn)).toBeCloseTo(Math.PI / 2, 6);
  });
});

describe('the arrow to what there is to see', () => {
  const eye = new THREE.Vector3(), turn = new THREE.Quaternion();
  it.each([['right', 5, 0, 0], ['up', 0, 5, 90], ['left', -5, 0, 180], ['down', 0, -5, -90]] as const)('points %s', (_, x, y, way) => {
    const found = offView({ eye, turn, target: new THREE.Vector3(x, y, -1) });
    expect(THREE.MathUtils.radToDeg(found.way)).toBeCloseTo(way, 6);
    expect(found.angle).toBeGreaterThan(OUT_OF_SIGHT);
  });
  it('knows what is behind', () => {
    expect(offView({ eye, turn, target: new THREE.Vector3(0, 0, 9) }).angle).toBeCloseTo(Math.PI, 6);
  });
});
