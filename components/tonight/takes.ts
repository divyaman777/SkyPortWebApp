/**
 * takes.ts
 *
 * For each kind of evening one shot, as a film crew would plan it: what stands
 * in front of the camera, how the camera moves, and where it comes to rest. The
 * last picture of a film is also the poster. People under the same sky are
 * dealt different sides, distances and tilts.
 */

import * as THREE from 'three';
import { FILM, type Look } from '@/components/cinema/darkroom';
import { HOOK_ROWS, OVER_IT_ALL, type TitlePlace } from '@/components/cinema/lettering';
import { moonPhaseAt, MoonShot } from '@/components/cinema/moon-shot';
import { NightEarth, type NightEarthOrder } from '@/components/cinema/night-earth';
import { OrbitShot } from '@/components/cinema/orbit-shot';
import { PlanetShot } from '@/components/cinema/planet-shot';
import { placeInPicture, type Stage } from '@/components/cinema/stage';
import { StationShot } from '@/components/cinema/station-shot';
import { FROM_AFAR, SwarmShot } from '@/components/cinema/swarm-shot';
import type { Dice } from '@/lib/dice';
import { dot, eciToJ2000, j2000ToEci, length, sunPosition, type Vec3 } from '@/lib/frames';
import { curve, lerp, lerpLog, type Key } from '@/lib/ride/curves';
import { getStateVector, observerEci } from '@/lib/satellite-engine';
import type { ShareFormat } from '@/lib/share/formats';
import { terrestrialDays } from '@/lib/solar/ephemeris';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';
import { LocalSky, starDirection, sunIn, type BirthStar, type Crowd, type Figure, type MoonView, type Pass, type Place, type Sight, type SkySpot, type TrackPoint, type WhiteNight } from '@/lib/tonight/evening';
import type { Post, Tonight } from '@/lib/tonight/tonight';

/** Second at which the music opens up and the camera has all but arrived. */
export const ARRIVAL = 6.4;
export const TONIGHT_FILM_SECONDS = 12;

export interface Take {
  look: Look;
  /** Of the giant word: where it stands, and how bright it is in the light of the scene. */
  title: TitlePlace & { power: number };
  /** True if the word comes up from behind the edge of the Earth. */
  rises: boolean;
  /** Exposes one moment of the film. `title` draws the word, behind whatever is in front of it. */
  expose: (seconds: number, title: () => void) => void;
  close: () => void;
}

export interface Set { stage: Stage; tonight: Tonight; post: Post; format: ShareFormat; dice: Dice }

/** The camera is under way from the first picture on, and is nearly still when the word can be read. */
const WAY: Key[] = [[-1.4, 0], [ARRIVAL, 0.95], [TONIGHT_FILM_SECONDS, 1]];
const wayAt = (seconds: number): number => curve(WAY, seconds);

/** A post has less room below its title. */
const LOWER: Record<ShareFormat, number> = { story: 0, post: 0.13 };

const MILKY_WAY = '/textures/cinema/milkyway-6k.webp';

async function loadMilkyWay({ stage: { gl } }: Set): Promise<THREE.Texture | null> {
  try {
    const map = await new THREE.TextureLoader().loadAsync(MILKY_WAY);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = gl.capabilities.getMaxAnisotropy();
    return map;
  } catch (err) {
    console.warn('[SKYPORT] The picture has no Milky Way:', err);
    return null;
  }
}

const openEarth = ({ stage, tonight, post }: Set, at: Date, details?: NightEarthOrder['details']): Promise<NightEarth> =>
  NightEarth.open({ city: tonight.city, hasLights: post.showsCity, catalogue: tonight.things.catalogue, at, gl: stage.gl, details });

// ─── A space station over the city ───────────────────────────

const [NEAR_THE_EDGE, WELL_PAST] = [22, 48]; // degrees over the horizon of the city

/** From -1, the Sun shines into the camera that looks past the station to the city, to 1, it shines from behind the camera. */
export function lightOnStation(noradId: number, { lat, lon }: Place, at: Date): number {
  const place = getStateVector({ noradId }, at)!.r;
  const toCity = observerEci(lat, lon, at, EARTH_RADIUS_KM).map((x, i) => x - place[i]) as Vec3;
  const sun = sunPosition(at);
  return -dot(toCity, sun) / (length(toCity) * length(sun));
}

/** When the city and the edge of the Earth are both in the picture: on the way in or on the way out, whichever has the better light. */
export function momentOverCity({ track, highest, craft }: Pass, city: Place, dice: Dice): { at: Date; light: number } {
  const lightAt = ({ at }: TrackPoint) => ({ at, light: lightOnStation(craft.noradId, city, at) });
  const fitting = track.filter(({ elevation, sunlit }) => sunlit > 0.95 && elevation > NEAR_THE_EDGE && elevation < WELL_PAST);
  if (fitting.length === 0) return lightAt(highest);
  const moments = [fitting.filter(({ at }) => at < highest.at), fitting.filter(({ at }) => at >= highest.at)]
    .filter(half => half.length > 0).map(half => lightAt(dice.pick(half)));
  const fromTheFront = moments.filter(({ light }) => light > 0);
  return fromTheFront.length > 0 ? dice.pick(fromTheFront) : moments.reduce((a, b) => (b.light > a.light ? b : a));
}

/** The film runs faster than the flight, so that the Earth can be seen to pass below. */
const TIME_LAPSE = 3;

async function filmStation(set: Set, pass: Pass): Promise<Take | null> {
  const { stage, tonight: { city }, dice, format } = set;
  const { at, light } = momentOverCity(pass, city, dice);
  const earth = await openEarth(set, at);
  const shot = await StationShot.open(stage.gl, pass.craft.noradId, earth, city, stage.aspect);
  if (!shot) {
    earth.close();
    return null;
  }
  const side = dice.pick([-1, 1]);
  const roll = side * dice.between(0, 5);
  const poster = { distance: dice.between(3.2, 3.6), x: side * dice.between(0, 0.06), y: -0.02 - LOWER[format], lift: dice.between(10, 13) };
  const begin = { distance: 0.95, x: -side * 0.5, y: -0.45, lift: 2 };
  return {
    look: { ...FILM, exposure: 1.1, bloom: 0.2, saturation: 1.12 },
    title: { ...OVER_IT_ALL[format], power: 1.7 },
    rises: false,
    expose: (seconds, title) => {
      const k = wayAt(seconds);
      const lapse = Math.min(0, seconds - TONIGHT_FILM_SECONDS) * TIME_LAPSE * 1000;
      shot.draw({
        at: new Date(at.getTime() + lapse), light, fov: 56, roll: roll + side * 14 * (1 - k), lift: lerp(begin.lift, poster.lift, k),
        distance: lerpLog(begin.distance, poster.distance, k), offset: { x: lerp(begin.x, poster.x, k), y: lerp(begin.y, poster.y, k) },
      }, title);
    },
    close: () => { shot.close(); earth.close(); },
  };
}

// ─── Planets ─────────────────────────────────────────────────

interface Portrait {
  look: Partial<Look>;
  power: number;
  /** Degrees from the noon side, and from the equator. */
  around: [number, number];
  above: [number, number];
  distance: [number, number];
  /** How far it stands from the middle towards its dark side, in half widths: a crescent has to be in the picture. */
  aside: [number, number];
  fov: number;
}

const PORTRAITS: Record<string, Portrait> = {
  saturn: { look: { exposure: 1.2, foot: 0.6 }, power: 1.4, aside: [-0.16, -0.06], around: [30, 48], above: [11, 17], distance: [4.3, 4.7], fov: 46 },
  jupiter: { look: { exposure: 0.8, contrast: 1.5, saturation: 1.35, foot: 0.72 }, power: 1.6, aside: [-0.16, -0.06], around: [22, 46], above: [2, 9], distance: [4.2, 4.5], fov: 42 },
  mars: { look: { exposure: 1.15, contrast: 1.35, saturation: 1.1, foot: 0.7 }, power: 1.2, aside: [-0.16, -0.06], around: [48, 74], above: [2, 12], distance: [4.2, 4.6], fov: 42 },
  // From space it has no features at all, but a bright, cream-coloured crescent
  venus: { look: { exposure: 2.6, contrast: 1.1, bloom: 0.34, saturation: 1.5, lights: [1.05, 0.98, 0.84] }, power: 0.65, aside: [0.16, 0.26], around: [108, 124], above: [2, 10], distance: [4.5, 4.8], fov: 42 },
  mercury: { look: { exposure: 1.3, contrast: 1.25 }, power: 1.1, aside: [-0.16, -0.06], around: [56, 82], above: [2, 10], distance: [4.2, 4.6], fov: 42 },
};

async function filmPlanet(set: Set, { at, body: { name } }: Sight): Promise<Take> {
  const { stage, tonight: { things }, dice, format } = set;
  const id = name.toLowerCase();
  const { look, power, fov, ...ranges } = PORTRAITS[id];
  const milkyWay = await loadMilkyWay(set);
  const shot = await PlanetShot.open(stage.gl, id, things.catalogue, milkyWay, stage.aspect);
  const side = dice.pick([-1, 1]);
  const poster = {
    around: side * dice.between(...ranges.around), above: dice.between(...ranges.above), distance: dice.between(...ranges.distance),
    roll: -side * dice.between(16, 26), x: side * dice.between(...ranges.aside), y: -0.28 - LOWER[format],
  };
  // A film may not begin in the dark: a crescent comes from its lit side, all others from over the edge of day
  const swing = side * (Math.abs(poster.around) > 90 ? -30 : 22);
  const days = terrestrialDays(at);
  return {
    look: { ...FILM, ...look },
    title: { ...OVER_IT_ALL[format], power },
    rises: false,
    expose: (seconds, title) => {
      const k = wayAt(seconds);
      shot.draw(days, {
        fov, around: lerp(poster.around + swing, poster.around, k), above: lerp(poster.above * 0.35, poster.above, k),
        distance: lerpLog(2.3, poster.distance, k), roll: lerp(poster.roll * 1.9, poster.roll, k),
        offset: { x: lerp(side * 0.5, poster.x, k), y: lerp(-0.1, poster.y, k) },
      }, title);
    },
    close: () => { shot.close(); milkyWay?.dispose(); },
  };
}

// ─── The Moon ────────────────────────────────────────────────

const THIN_CRESCENT_EXPOSURE = 20;
const [EARTHSHINE, NO_EARTHSHINE_FROM] = [0.03, 0.4]; // share of sunlight on a thin crescent; lit share from which a camera no longer sees it

async function filmMoon(set: Set, { at }: MoonView): Promise<Take> {
  const { stage, tonight: { place, things }, dice, format } = set;
  const shot = await MoonShot.open(stage.gl, things.catalogue, stage.aspect);
  const days = terrestrialDays(at);
  const zenith = eciToJ2000(observerEci(place.lat, place.lon, at, 1), at);
  const { lit, towardsSun } = moonPhaseAt(days, zenith);
  const earthshine = EARTHSHINE * Math.max(0, 1 - lit / NO_EARTHSHINE_FROM);
  // 0 for a thin crescent, which needs a long exposure
  const fullness = Math.min(1, lit * 1.6);
  // In a post the sunlit rim of a crescent would lie below the picture
  const smaller = format === 'post' ? 1 - fullness : 0;
  const poster = { distance: dice.between(4.1, 4.4) + 0.83 * smaller, x: dice.between(-0.08, 0.08), y: -0.31 - LOWER[format] + 0.14 * smaller };
  // Begins where day turns into night, because the shadows are longest there
  const edge = (1 - 2 * lit) * 0.92;
  const near = 1.9;
  const begin = { x: -towardsSun.x * edge * near, y: -towardsSun.y * edge * near };
  const exposure = lerpLog(THIN_CRESCENT_EXPOSURE, 1.7, fullness);
  return {
    look: { ...FILM, exposure, contrast: 1.12, foot: lerp(0.15, 0.72, fullness) },
    title: { ...OVER_IT_ALL[format], power: 1.6 / exposure },
    rises: false,
    expose: (seconds, title) => {
      const k = wayAt(seconds);
      shot.draw(days, {
        fov: 42, zenith, earthshine, distance: lerpLog(poster.distance / near, poster.distance, k),
        offset: { x: lerp(begin.x, poster.x, k), y: lerp(begin.y, poster.y, k) },
      }, title);
    },
    close: () => shot.close(),
  };
}

// ─── The sky over the edge of the Earth ──────────────────────

/** In half widths of the picture: where the edge of the Earth lies, and how high the subject may stand. */
const SKY_ROOM: Record<ShareFormat, { edge: number; highest: number }> = { story: { edge: -1.24, highest: 0.72 }, post: { edge: -0.7, highest: 0.62 } };
const OVER_THE_EDGE: Record<ShareFormat, TitlePlace> = { story: { foot: 1330, largest: 330, hook: HOOK_ROWS.story }, post: { foot: 945, largest: 250, hook: HOOK_ROWS.post } };
const BACK_KM = 800;
const HEIGHT_KM = 420;
const EDGE_ELEVATION = -12.6; // degrees, from that far behind the city
const [NARROW, WIDE] = [58, 96];

/** Degrees over the middle of the picture. */
const angleTo = (y: number, fov: number): number => THREE.MathUtils.radToDeg(Math.asin(placeInPicture({ x: 0, y }, fov).y));
const WIDEST_AT = 0.86; // half widths from the middle

export interface SkyFrame { azimuth: number; elevation: number; fov: number }

/** Where something in the sky stands in the picture, in half widths from its middle. */
export function placeIn({ azimuth, elevation, fov }: SkyFrame, spot: SkySpot): { x: number; y: number } {
  const rad = THREE.MathUtils.degToRad;
  const [turn, up, tilt] = [rad(spot.azimuth - azimuth), rad(spot.elevation), rad(elevation)];
  const [ahead, right, high] = [Math.cos(up) * Math.cos(turn), Math.cos(up) * Math.sin(turn), Math.sin(up)];
  const depth = ahead * Math.cos(tilt) + high * Math.sin(tilt);
  const halfWidth = -1 / placeInPicture({ x: 0, y: 1 }, fov).z * placeInPicture({ x: 0, y: 1 }, fov).y;
  return depth <= 0 ? { x: Infinity, y: Infinity } : { x: right / depth / halfWidth, y: (high * Math.cos(tilt) - ahead * Math.sin(tilt)) / depth / halfWidth };
}

/** The narrowest lens that holds the edge of the Earth and all of a constellation. */
export function frameSky(spots: SkySpot[], format: ShareFormat): SkyFrame {
  const { edge, highest } = SKY_ROOM[format];
  // The middle between its two sides, also across due north
  const turns = spots.map(({ azimuth }) => ((azimuth - spots[0].azimuth + 540) % 360) - 180);
  const azimuth = (spots[0].azimuth + (Math.min(...turns) + Math.max(...turns)) / 2 + 360) % 360;
  const top = Math.max(...spots.map(({ elevation }) => elevation));
  for (let fov = NARROW; ; fov++) {
    const onEdge = EDGE_ELEVATION - angleTo(edge, fov);
    // Too high even for the widest: then the Earth sinks out of the picture
    const frame = { azimuth, fov, elevation: fov < WIDE ? onEdge : Math.max(onEdge, top - angleTo(highest, fov)) };
    const places = spots.map(spot => placeIn(frame, spot));
    if (fov >= WIDE || places.every(({ x, y }) => Math.abs(x) < WIDEST_AT && y < highest)) return frame;
  }
}

interface SkyPlan {
  /** All that has to be in the picture. */
  spots: SkySpot[];
  look?: Partial<Look>;
  power: number;
  /** What is added to the sky, and how it changes during the film. */
  prepare: (shot: OrbitShot) => (seconds: number) => void;
}

/** Begins over the lights of the city and looks up, until the subject stands over the edge of the Earth. */
async function filmSky(set: Set, at: Date, { spots, look, power, prepare }: SkyPlan): Promise<Take> {
  const { stage, tonight: { city }, dice, format } = set;
  const [earth, milkyWay] = await Promise.all([openEarth(set, at), loadMilkyWay(set)]);
  const shot = new OrbitShot(stage.gl, earth, city, at, milkyWay, stage.aspect);
  const change = prepare(shot);
  const poster = frameSky(spots, format);
  const aside = dice.between(-2, 2);
  const roll = dice.between(-4, 4);
  return {
    look: { ...FILM, exposure: 2.2, contrast: 1.12, bloom: 0.14, ...look },
    title: { ...OVER_THE_EDGE[format], power },
    rises: true,
    expose: (seconds, title) => {
      const k = wayAt(seconds);
      change(seconds);
      shot.draw({
        at, azimuth: poster.azimuth + aside + 24 * (1 - k), elevation: lerp(-38, poster.elevation, k), fov: poster.fov,
        roll: lerp(roll + 10, roll, k), heightKm: HEIGHT_KM, backKm: lerp(BACK_KM * 1.25, BACK_KM, k),
      }, title);
    },
    close: () => { shot.close(); earth.close(); milkyWay?.dispose(); },
  };
}

const [LINES_FROM, LINES_UNTIL] = [3.4, 6.2]; // seconds

/** Of every star in its lines. */
function cornersOf(place: Place, at: Date, lines: number[][]): SkySpot[] {
  const sky = new LocalSky(place, at);
  return lines.flatMap(line => Array.from({ length: line.length / 2 }, (_, k) => sky.spotOf(j2000ToEci(starDirection(line[2 * k], line[2 * k + 1]), at))));
}

const filmFigure = (set: Set, { at, lines }: Figure): Promise<Take> => filmSky(set, at, {
  spots: cornersOf(set.tonight.place, at, lines), power: 0.85,
  prepare: shot => {
    const { uDrawn } = shot.addFigure(lines).uniforms;
    return seconds => { uDrawn.value = curve([[LINES_FROM, 0], [LINES_UNTIL, 1]], seconds); };
  },
});

const filmBirthStar = (set: Set, { at, body, place: [ra, dec] }: BirthStar): Promise<Take> => filmSky(set, at, {
  spots: [body], power: 0.85,
  prepare: shot => {
    const { uPower } = shot.addMark(ra, dec, new THREE.Color(1, 0.94, 0.86)).uniforms;
    return seconds => { uPower.value = curve([[2, 0.12], [ARRIVAL, 1], [TONIGHT_FILM_SECONDS, 1.15]], seconds); };
  },
});

const filmWhiteNight = (set: Set, { at }: WhiteNight): Promise<Take> => {
  const sun = sunIn(new LocalSky(set.tonight.place, at));
  return filmSky(set, at, { spots: [{ azimuth: sun.azimuth, elevation: 8 }], look: { exposure: 0.7, contrast: 1 }, power: 2.4, prepare: () => () => {} });
};

// ─── All satellites ──────────────────────────────────────────

async function filmCrowd(set: Set, { at, members }: Crowd): Promise<Take> {
  const { stage, tonight: { city }, dice, format } = set;
  const earth = await openEarth(set, at, FROM_AFAR);
  const shot = new SwarmShot(stage.gl, earth, city, members, stage.aspect);
  const [azimuth, turn] = [dice.between(0, 360), dice.pick([-1, 1]) * 46];
  return {
    look: { ...FILM, exposure: 1.15, bloom: 0.16, saturation: 1.1, foot: 0.85 },
    title: { ...OVER_IT_ALL[format], power: 1.6 },
    rises: false,
    expose: (seconds, title) => {
      const k = wayAt(seconds);
      shot.draw({
        at, fov: 46, roll: 0, azimuth: azimuth + turn * (1 - k), elevation: lerp(62, 26, k), distanceKm: lerpLog(3600, 8600, k),
        aimKm: lerp(200, format === 'story' ? 1050 : 1500, k), drawn: lerp(0.12, 1, Math.min(1, seconds / ARRIVAL)),
      }, title);
    },
    close: () => { shot.close(); earth.close(); },
  };
}

/** Null if the craft has no model to film. */
export function openTake(set: Set): Promise<Take | null> {
  const { evening } = set.post;
  switch (evening.kind) {
    case 'pass': return filmStation(set, evening);
    case 'sight': return filmPlanet(set, evening);
    case 'moon': return filmMoon(set, evening);
    case 'figure': return filmFigure(set, evening);
    case 'birth-star': return filmBirthStar(set, evening);
    case 'crowd': return filmCrowd(set, evening);
    case 'white-night': return filmWhiteNight(set, evening);
  }
}

