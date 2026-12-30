import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '@/lib/catalog';
import { constellationOf, MEANINGS, officialName } from '@/lib/point/constellations';
import { mapSky, MAP_SIZE, starsShown } from '@/lib/point/daylight';
import { eyeNote } from '@/lib/point/eye';
import { Eyepiece } from '@/lib/point/eyepiece';
import { findGoal, firstGoal, lineUpWith, thingsIn } from '@/lib/point/goal';
import { guideTo, pickAimed, type Aim } from '@/lib/point/guide';
import { horizontalField, magneticDeclination } from '@/lib/point/magnetic-field';
import { pickOverhead } from '@/lib/point/overhead';
import { followTurn, lensFor, northFromCompass, spotOf, SteadyTurn, towards, turnOfPhone, turnTo } from '@/lib/point/phone-pose';
import { constellationAt, describe as describeThing, describeSatellite, gatherStars, nextPass, starsToGround } from '@/lib/point/things';
import { getStateVector, lookAnglesFrom, registerTLE } from '@/lib/satellite-engine';
import { CRAFTS, LocalSky, starDirection, sunElevation } from '@/lib/tonight/evening';
import type { SkyFigures } from '@/lib/tonight/sky-things';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const catalog = read('catalog.json');
for (const id of [25544, 48274, 20580]) {
  const [, , line1, line2] = (catalog.sats as string[][]).find(([, , line]) => Number(line.slice(2, 7)) === id)!;
  registerTLE(id, line1, line2);
}
const NOW = new Date(catalog.generatedAt);
const STARS = gatherStars(read('star-distances.json'), (read('sky-figures.json') as SkyFigures).stars);
const [PUNE, LONDON, SYDNEY] = [{ lat: 18.52, lon: 73.86 }, { lat: 51.51, lon: -0.13 }, { lat: -33.87, lon: 151.21 }];
const HOUR = 3_600_000;
/** The first moment from NOW, hour by hour, at which something holds. */
const momentWhen = (holds: (at: Date) => boolean): Date => {
  for (let k = 0; k < 24 * 40; k++) if (holds(new Date(NOW.getTime() + k * HOUR))) return new Date(NOW.getTime() + k * HOUR);
  throw new Error('Never');
};

const looksAt = (turn: THREE.Quaternion) => spotOf(new THREE.Vector3(0, 0, -1).applyQuaternion(turn));
const topOf = (turn: THREE.Quaternion) => new THREE.Vector3(0, 1, 0).applyQuaternion(turn);

describe('magnetic north', () => {
  // From WMM2025_TestValues.txt, which NOAA publishes with the model: years since 2025, altitude, latitude, longitude, declination, north, east
  it.each([
    [0, 28, 89, -121, -99.77, -255.388723, -1482.460628],
    [0, 65, 43, 93, 0.50, 24299.852822, 210.517066],
    [0, 51, -33, 109, -5.49, 21737.778822, -2090.274098],
    [0, 3, -50, -103, 27.96, 19526.532799, 10362.990980],
    [0, 18, 0, 21, 1.29, 29274.811882, 659.800118],
    [0.5, 6, -36, -137, 20.28, 23781.930678, 8786.698927],
    [0.5, 63, 26, 81, 0.51, 34802.613433, 308.431881],
  ])('is where NOAA’s own test values have it (%s years, %s km, %s, %s)', (years, altitude, lat, lon, declination, north, east) => {
    const field = horizontalField(lat, lon, years, altitude);
    expect(field.north).toBeCloseTo(north, 1);
    expect(field.east).toBeCloseTo(east, 1);
    expect((Math.atan2(field.east, field.north) * 180) / Math.PI).toBeCloseTo(declination, 1);
  });

  it('is nearly true north in India and far from it in Seattle', () => {
    const now = new Date('2026-12-30T12:00:00Z');
    expect(Math.abs(magneticDeclination(18.52, 73.86, now))).toBeLessThan(1);
    expect(magneticDeclination(47.6, -122.3, now)).toBeGreaterThan(14);
  });
});

describe('where a phone points', () => {
  it('looks at the horizon when it is held upright, and north when its angles say so', () => {
    const turn = turnOfPhone({ alpha: 0, beta: 90, gamma: 0 }, 0);
    expect(looksAt(turn).elevation).toBeCloseTo(0, 5);
    expect(Math.abs(Math.sin((looksAt(turn).azimuth * Math.PI) / 180))).toBeCloseTo(0, 5);
    expect(new THREE.Vector3(0, 0, -1).applyQuaternion(turn).z).toBeCloseTo(-1, 5);
    expect(topOf(turn).y).toBeCloseTo(1, 5);
  });

  it('looks up when it is tilted back, and at the ground when it lies on a table', () => {
    expect(looksAt(turnOfPhone({ alpha: 0, beta: 135, gamma: 0 }, 0)).elevation).toBeCloseTo(45, 5);
    expect(looksAt(turnOfPhone({ alpha: 0, beta: 0, gamma: 0 }, 0)).elevation).toBeCloseTo(-90, 3);
  });

  it('turns to the east when the angle that runs against the clock grows backwards', () => {
    const { azimuth, elevation } = looksAt(turnOfPhone({ alpha: 270, beta: 120, gamma: 0 }, 0));
    expect(azimuth).toBeCloseTo(90, 5);
    expect(elevation).toBeCloseTo(30, 5);
  });

  it('keeps its direction when the picture turns with the screen, and the picture stays upright', () => {
    // Held on its side, with the top edge to the left: the screen then counts 90 degrees
    const flat = turnOfPhone({ alpha: 0, beta: 0, gamma: -90 }, 90);
    expect(looksAt(flat).elevation).toBeCloseTo(0, 5);
    expect(topOf(flat).y).toBeCloseTo(1, 5);
  });

  it('finds true north from an iPhone’s compass, wherever its own angles start', () => {
    // The top edge points to magnetic 80 degrees, which is 90 from true north where the needle is 10 degrees off
    const tilt = { alpha: 200, beta: 40, gamma: 5 };
    const offset = northFromCompass(tilt, 80, 10)!;
    const top = topOf(turnOfPhone({ ...tilt, alpha: tilt.alpha + offset }, 0));
    expect(spotOf(top).azimuth).toBeCloseTo(90, 5);
  });

  it('does not ask the compass while the phone is held up at the sky', () => {
    expect(northFromCompass({ alpha: 10, beta: 90 }, 80, 0)).toBeNull();
    expect(northFromCompass({ alpha: 10, beta: 130 }, 80, 0)).toBeNull();
  });

  it('settles between two directions the short way round north', () => {
    const north = new SteadyTurn();
    expect(north.value).toBeNull();
    north.add(170, 1);
    north.add(-170, 0.5);
    expect(Math.abs(north.value!)).toBeCloseTo(180, 5);
  });

  it('follows a large turn within a moment and holds still against a trembling hand', () => {
    const [from, far, near] = [turnTo(0, 0), turnTo(90, 0), turnTo(0.2, 0)];
    const [quick, calm] = [from.clone(), from.clone()];
    for (let k = 0; k < 18; k++) followTurn(quick, far, 1 / 60);
    followTurn(calm, near, 1 / 60);
    expect(THREE.MathUtils.radToDeg(quick.angleTo(far))).toBeLessThan(6);
    expect(calm.angleTo(from) / from.angleTo(near)).toBeLessThan(0.15);
  });

  it.each([[0, 0], [90, 30], [200, -10], [359, 80]])('goes from a spot to a direction and back (%s, %s)', (azimuth, elevation) => {
    expect(spotOf(towards(azimuth, elevation)).azimuth).toBeCloseTo(azimuth, 4);
    expect(looksAt(turnTo(azimuth, elevation)).azimuth).toBeCloseTo(azimuth, 4);
    expect(looksAt(turnTo(azimuth, elevation)).elevation).toBeCloseTo(elevation, 4);
  });

  it('sees along the long side of the screen what the camera sees', () => {
    expect(lensFor(390, 844)).toBeCloseTo(62, 5); // longer than the video: all of its length shows
    const sideways = lensFor(844, 390);
    expect(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(sideways / 2)) * (844 / 390)))).toBeCloseTo(62, 5);
    expect(lensFor(820, 1180)).toBeLessThan(62); // squarer: the ends are cut off
  });
});

describe('the light of the sky', () => {
  const at = (map: Float32Array, row: number, column: number) => [...map.slice((row * MAP_SIZE + column) * 4, (row * MAP_SIZE + column) * 4 + 3)];
  const degrees = Math.PI / 180;

  it('is blue overhead by day, and orange towards a Sun that sets', () => {
    const [noonRed, , noonBlue] = at(mapSky(60 * degrees).light, MAP_SIZE - 1, 0);
    expect(noonBlue / noonRed).toBeGreaterThan(3);
    const [duskRed, , duskBlue] = at(mapSky(-2 * degrees).light, 4, 0);
    expect(duskRed / duskBlue).toBeGreaterThan(10);
  });

  it('goes out as the Sun sinks, and the stars come out', () => {
    const light = [30, 0, -6, -12, -18].map(sun => mapSky(sun * degrees).average);
    for (let k = 1; k < light.length; k++) expect(light[k]).toBeLessThan(light[k - 1]);
    expect([5, -18].map(starsShown)).toEqual([0, 1]);
  });
});

describe('what the eye can see', () => {
  it('sees the half Moon by day, Venus soon after sunset, and faint stars only in the dark', () => {
    expect(eyeNote(-10, 30).isVisible).toBe(true);
    expect(eyeNote(-4.2, 30).isVisible).toBe(false);
    expect(eyeNote(-4.2, -3).isVisible).toBe(true);
    expect(eyeNote(3.5, -8).isVisible).toBe(false);
    expect(eyeNote(3.5, -20)).toEqual({ isVisible: true, text: 'You can see it away from city lights' });
    expect(eyeNote(-2.5, -30, 3).text).toContain('free view to the horizon');
    expect(eyeNote(7.8, -30).text).toContain('Binoculars');
  });
});

describe('the eyepiece', () => {
  const eye = new Eyepiece();
  const spot = { x: 0, y: 0 };

  it('has what it looks at in the middle, and what is higher or further right where it belongs', () => {
    eye.set(turnTo(120, 30), 60, 400, 800);
    expect(eye.place(towards(120, 30), spot)).toBe(true);
    expect([spot.x, spot.y].map(Math.round)).toEqual([200, 400]);
    eye.place(towards(120, 40), spot);
    expect(spot.y).toBeLessThan(400);
    eye.place(towards(130, 30), spot);
    expect(spot.x).toBeGreaterThan(200);
    expect(eye.place(towards(300, -30), spot)).toBe(false); // behind
    expect(eye.awayFrom(towards(120, 40))).toBeCloseTo(10, 5);
  });

  it('puts a star in the same place, whichever axes it is given on', () => {
    const sky = new LocalSky(SYDNEY, NOW);
    const toGround = starsToGround(sky);
    const sirius = new THREE.Vector3(...starDirection(101.29, -16.72));
    const onGround = sirius.clone().transformDirection(toGround);
    const { azimuth, elevation } = spotOf(onGround);
    eye.set(turnTo(azimuth + 8, elevation - 5), 60, 400, 800);
    const other = { x: 0, y: 0 };
    eye.place(onGround, spot);
    eye.on(toGround).place(sirius, other);
    expect(other.x).toBeCloseTo(spot.x, 3);
    expect(other.y).toBeCloseTo(spot.y, 3);
  });

  it('knows which way is up on the screen, also when the phone leans', () => {
    eye.set(turnTo(0, 20), 60, 400, 800);
    expect(eye.leanAt(towards(0, 20))).toBeCloseTo(0, 5);
    eye.set(turnTo(0, 20).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 6)), 60, 400, 800);
    expect(Math.abs(eye.leanAt(towards(0, 20)))).toBeCloseTo(Math.PI / 6, 5);
  });
});

describe('leading the visitor', () => {
  it.each([
    [90, 30, 'Turn right and look higher'], [270, 0, 'Turn left'], [175, 0, 'Turn around'], [3, 40, 'Look higher'], [0, 1, 'Right here'], [6, 3, 'Nearly there'],
  ])('says how to turn from the northern horizon to %s, %s', (azimuth, elevation, text) => {
    expect(guideTo(towards(azimuth, elevation), turnTo(0, 0)).text).toBe(text);
  });

  it('points the arrow to the right and up', () => {
    expect(guideTo(towards(20, 0), turnTo(0, 0)).bearing).toBeCloseTo(0, 5);
    expect(guideTo(towards(0, 20), turnTo(0, 0)).bearing).toBeCloseTo(Math.PI / 2, 5);
  });

  it('means a planet rather than a satellite beside it, but a satellite that is right in the middle', () => {
    const near = (satellite: number, planet: number): Aim[] => [
      { id: 'satellite-1', kind: 'satellite', away: satellite, isUnlikely: true }, { id: 'planet-Mars', kind: 'planet', away: planet, isUnlikely: false },
    ];
    expect(pickAimed(near(0.5, 0.8), null)).toBe('planet-Mars');
    expect(pickAimed(near(0.1, 3), null)).toBe('satellite-1');
    expect(pickAimed(near(3, 6), null)).toBeNull();
  });

  it('does not flicker between two neighbours', () => {
    const near: Aim[] = [{ id: 'a', kind: 'star', away: 1, isUnlikely: false }, { id: 'b', kind: 'star', away: 0.9, isUnlikely: false }];
    expect(pickAimed(near, 'a')).toBe('a');
    expect(pickAimed(near, null)).toBe('b');
  });
});

describe('what is in the sky', () => {
  it('stands where the rest of the app has it', () => {
    const sky = new LocalSky(PUNE, NOW);
    for (const craft of CRAFTS) {
      const { azimuth, elevation } = lookAnglesFrom(PUNE.lat, PUNE.lon, getStateVector(craft, NOW)!.r, NOW);
      const found = pickOverheadOf(craft.noradId, sky);
      if (elevation > 1) expect(found).not.toBeNull();
      if (found) {
        expect(found.azimuth).toBeCloseTo(azimuth, 1);
        expect(found.elevation).toBeCloseTo(elevation, 1);
      }
    }
  });

  /** The way of the crowd: from two positions, and only if it is up. */
  function pickOverheadOf(noradId: number, sky: LocalSky) {
    const moment = (at: Date) => ({ sky: new LocalSky(PUNE, at), read: (_: number, out: number[]) => { getStateVector({ noradId }, at)!.r.forEach((x, k) => { out[k] = x; }); return true; } });
    const [candidate] = pickOverhead(moment(sky.at), moment(new Date(sky.at.getTime() + 20_000)), 1);
    if (!candidate) return null;
    const r = getStateVector({ noradId }, sky.at)!.r;
    const away = r.map((x, k) => x - sky.origin[k]);
    const on = (axis: number[]) => away.reduce((sum, x, k) => sum + x * axis[k], 0);
    return spotOf(new THREE.Vector3(on(sky.east), on(sky.up), -on(sky.north)));
  }

  it('names the constellation that a star belongs to', () => {
    const at = momentWhen(moment => thingsIn(new LocalSky(PUNE, moment), STARS).some(({ name, elevation }) => name === 'Betelgeuse' && elevation > 20));
    const sky = new LocalSky(PUNE, at);
    const { direction } = thingsIn(sky, STARS).find(({ name }) => name === 'Betelgeuse')!;
    expect(constellationAt(direction, sky)).toBe('Orion');
  });

  it('knows what every constellation is called, and has a figure for each', () => {
    const names = new Set<string>();
    for (let ra = 0; ra < 24; ra += 0.1) for (let dec = -89; dec < 90; dec++) names.add(constellationOf(ra, dec));
    expect(names.size).toBe(88);
    expect([...names].sort()).toEqual(Object.keys(MEANINGS).sort());
    expect(new Set((read('sky-figures.json') as SkyFigures).figures.map(([name]) => officialName(name)))).toEqual(names);
  });

  it('has the famous stars that are too far away to measure, each once', () => {
    const names = STARS.map(([name]) => name);
    expect(names).toEqual(expect.arrayContaining(['Sirius', 'Canopus', 'Betelgeuse', 'Rigel', 'Antares', 'Deneb', 'Rigil Kentaurus']));
    expect(names).not.toContain('Toliman'); // the other half of Rigil Kentaurus
    expect(new Set(names).size).toBe(names.length);
  });

  it('tells how far things are, and never sends anyone’s eyes to the Sun', () => {
    const sky = new LocalSky(PUNE, NOW);
    const things = thingsIn(sky, STARS);
    const words = (id: string) => describeThing(things.find(other => other.id === id)!, sky, STARS, sunElevation(PUNE, NOW));
    expect(words('star-Sirius').facts[0]).toBe('8.6 light-years away');
    expect(words('star-Sirius').kind).toBe('Star in Canis Major');
    expect(words('moon').facts[0]).toMatch(/^(3[5-9]\d|40\d),\d{3} km away$/);
    expect(words('sun').eye).toEqual({ isVisible: false, text: 'Never look at it without eclipse glasses' });
  });

  it('describes a satellite without promising that it can be seen', () => {
    const [name, category, line1, line2] = catalog.sats.find(([other]: string[]) => other.startsWith('STARLINK')) as [string, CatalogEntry['category'], string, string];
    const { title, facts, eye } = describeSatellite({ noradId: Number(line1.slice(2, 7)), name, category, line1, line2 }, 812.4, 549.7, true, true);
    expect(title).toBe(name);
    expect(facts.slice(0, 2)).toEqual(['812 km away', 'Flies 550 km up']);
    expect(facts[2]).toMatch(/^Launched in 20(19|2\d)$/);
    expect(eye?.isVisible).toBe(false);
  });
});

describe('what to look for', () => {
  it('leads to the station itself while it passes, and to where it appears before that', () => {
    const pass = [PUNE, SYDNEY].flatMap(place => nextPass(place, CRAFTS[0], NOW) ? [{ place, pass: nextPass(place, CRAFTS[0], NOW)! }] : [])[0];
    expect(pass).toBeDefined();
    const { place, pass: { first, highest, track } } = pass;
    const before = findGoal('station-25544', place, STARS, new Date(track[0].at.getTime() - 5 * 60_000))!;
    expect(before.note).toMatch(/^You can see it .+ at \d.+\. It appears in the (north|south|east|west)/);
    expect(spotOf(before.meetingPoint!).azimuth).toBeCloseTo(first.azimuth, 3);
    const during = findGoal('station-25544', place, STARS, highest.at)!;
    expect(during.meetingPoint).toBeNull();
    expect(during.note).toMatch(/^Flying over you now, gone at /);
  });

  it('knows where and when something rises, and what never does', () => {
    const at = momentWhen(moment => thingsIn(new LocalSky(PUNE, moment), STARS).some(({ id, elevation }) => id === 'star-Sirius' && elevation < -20));
    const sirius = findGoal('star-Sirius', PUNE, STARS, at)!;
    expect(sirius.note).toMatch(/^It comes up .+ in the (east|south-east)$/);
    expect(spotOf(sirius.meetingPoint!).elevation).toBeCloseTo(1, 3);
    expect(findGoal('star-Rigil Kentaurus', LONDON, STARS, NOW)!.note).toBe('It never comes up where you are');
  });

  it('starts with something that is up, or else with the station', () => {
    for (let hour = 0; hour < 24; hour += 3) {
      const now = new Date(NOW.getTime() + hour * HOUR);
      const id = firstGoal(LONDON, STARS, now, sunElevation(LONDON, now));
      const thing = thingsIn(new LocalSky(LONDON, now), STARS).find(other => other.id === id);
      if (thing) expect(thing.elevation).toBeGreaterThan(8);
      else expect(id).toBe('station-25544');
      expect(id).not.toBe('sun');
    }
  });

  it('never lines the compass up with the Sun, or with anything next to it', () => {
    for (let hour = 0; hour < 24 * 28; hour += 5) {
      const now = new Date(NOW.getTime() + hour * HOUR);
      const things = thingsIn(new LocalSky(SYDNEY, now), STARS);
      const sun = things.find(({ kind }) => kind === 'sun')!;
      const reference = lineUpWith(things, sun.elevation);
      if (!reference) continue;
      expect(reference.kind).not.toBe('sun');
      if (sun.elevation > 0) expect(THREE.MathUtils.radToDeg(reference.direction.angleTo(sun.direction))).toBeGreaterThan(25);
    }
  });
});
