/**
 * finder.ts
 *
 * The sky finder itself: where the phone points, what is there, and which way the
 * visitor has to turn. It draws on its own canvases for every picture, and tells
 * the page around it only when its words change.
 */

import * as THREE from 'three';
import type { Catalog, CatalogEntry } from '@/lib/catalog';
import type { Vec3 } from '@/lib/frames';
import { starsShown } from '@/lib/point/daylight';
import { Eyepiece } from '@/lib/point/eyepiece';
import { findGoal, firstGoal, lineUpWith, type Goal } from '@/lib/point/goal';
import { FOUND, guideTo, pickAimed, type Aim } from '@/lib/point/guide';
import { magneticDeclination } from '@/lib/point/magnetic-field';
import { Overhead, type Candidate } from '@/lib/point/overhead';
import { followTurn, lensFor, spotOf, turnTo, VIDEO_LONG_SIDE } from '@/lib/point/phone-pose';
import { PhoneSensors } from '@/lib/point/sensors';
import { bodiesIn, constellationAt, describe, describeSatellite, gatherStars, starsIn, starsToGround, stationsIn, type BrightStar, type Description, type Thing } from '@/lib/point/things';
import { getTLE, isSkyDark } from '@/lib/satellite-engine';
import { SATELLITE_REGISTRY } from '@/lib/satellite-registry';
import { loadPosterFont } from '@/lib/share/formats';
import { CRAFTS, LocalSky, type Place } from '@/lib/tonight/evening';
import { loadSkyThings, loadStarDistances, type SkyThings } from '@/lib/tonight/sky-things';
import { loadMoonMap, paintMoon } from './moon-face';
import { SkyInk } from './sky-ink';
import { MOST_SHOWN, SkyStage } from './sky-stage';

export interface PointParts { things: SkyThings; stars: BrightStar[]; font: string; milkyWay: THREE.Texture; moonMap: ImageData }

export async function loadPointParts(): Promise<PointParts> {
  const [things, distances, font, milkyWay, moonMap] = await Promise.all([
    loadSkyThings(), loadStarDistances(), loadPosterFont(), new THREE.TextureLoader().loadAsync('/textures/milkyway-2k.jpg'), loadMoonMap(),
  ]);
  return { things, stars: gatherStars(distances, things.stars), font, milkyWay, moonMap };
}

/** What the phone points at, in words, and what the app can open for it. */
export interface Finding extends Description { id: string; noradId: number | null }

/** Something to look for by name. */
export interface Choice { id: string; name: string; isUp: boolean }

export interface FinderNews {
  finding: Finding | null;
  constellation: string | null;
  goal: { id: string; name: string; text: string; note: string | null; isFound: boolean } | null;
  choices: Choice[];
  /** Null if there is nothing to line up with. Only filled in while lining up. */
  lineUp: string | null;
  /** 'none': nothing says how the phone is held. 'lost': it has not been held flat yet, so north is unknown. */
  compass: 'none' | 'lost' | 'unsure' | 'good';
  /** The visitor looks around by hand. */
  isFree: boolean;
  /** Of the middle of the screen, whole degrees. */
  azimuth: number;
  elevation: number;
}

export const NO_NEWS: FinderNews = { finding: null, constellation: null, goal: null, choices: [], lineUp: null, compass: 'none', isFree: true, azimuth: 0, elevation: 0 };

const [SKY_EVERY, BODIES_EVERY, WORDS_EVERY, FACTS_EVERY, MOON_EVERY] = [0.25, 5, 0.12, 1, 60]; // seconds
const EARTH_RADIUS = 6371;
const [LIT, SHADED] = [0.42, 0.14]; // how bright to draw a satellite
/** Without the camera's picture there is nothing to match, and more sky is nicer. */
const [WIDE, WIDE_ON_COMPUTERS] = [72, 92]; // degrees along the long side
const [NEAREST, WIDEST] = [0.12, 1.25]; // zoom
const HAND_SECONDS = 0.07;
const GLIDE_SECONDS = 0.45;
const HIGHEST_LOOK = 89;
const LET_GO = 16; // degrees from something that has been found, after which it is no longer looked for
const TAP_REACH = 36; // pixels
const STARS_OFFERED = 6;
const MOST_PIXELS = 2;
/** These are drawn by name, not as one of the crowd. */
const NAMED = new Set(CRAFTS.map(({ noradId }) => noradId));

interface Aimed { id: string; kind: Thing['kind']; name: string; direction: THREE.Vector3; drift: THREE.Vector3 | null; candidate: Candidate | null }

export class Finder {
  /** The picture of the camera lies behind the sky. */
  hasCamera = false;
  showsSatellites = true;
  isLiningUp = false;
  /** Until the visitor has started. */
  private isWaiting = true;
  isRed = false;
  private readonly stage: SkyStage;
  private readonly ink: SkyInk;
  private readonly eye = new Eyepiece();
  private sensors: PhoneSensors | null = null;
  private overhead: Overhead | null = null;
  private place: Place;
  private readonly clocks = { sky: 0, bodies: 0, words: 0, facts: 0, moon: 0 };
  private sky!: LocalSky;
  private readonly toGround = new THREE.Matrix4();
  private bodies: Thing[] = [];
  private stars: Thing[] = [];
  private stations: Thing[] = [];
  private sunElevation = 0;
  private readonly shown = new THREE.Quaternion();
  /** Where the visitor has turned the picture to by hand, and how far it has got. */
  private hand = { azimuth: 180, elevation: 28, seconds: HAND_SECONDS };
  private readonly turned = { azimuth: 180, elevation: 28 };
  /** Turned by hand, the picture goes along with a station until somebody touches it. */
  private goesAlong = false;
  private isFree = true;
  private wasByHand = true;
  private zoom = 1;
  /** For each satellite that is drawn, which one it is. */
  private readonly crowd: Candidate[] = [];
  private goal: Goal | null = null;
  private wasFound = false;
  private aimed: Aimed | null = null;
  private pinned: string | null = null;
  private finding: Finding | null = null;
  private constellation: string | null = null;
  private lastNews = '';
  private size = { width: 1, height: 1 };
  private frame = 0;
  private lastTime = 0;

  constructor(skyCanvas: HTMLCanvasElement, inkCanvas: HTMLCanvasElement, private readonly parts: PointParts, place: Place, private readonly onNews: (news: FinderNews) => void) {
    this.place = place;
    this.stage = new SkyStage(skyCanvas, parts.things.catalogue, parts.milkyWay);
    this.ink = new SkyInk(inkCanvas, parts.things, parts.font);
    this.refreshSky(new Date());
    this.lookFor(firstGoal(place, parts.stars, new Date(), this.sunElevation));
    this.turned.azimuth = this.hand.azimuth;
    this.turned.elevation = this.hand.elevation;
    this.frame = requestAnimationFrame(this.tick);
  }

  // ─── What the page says ────────────────────────────────────

  resize(width: number, height: number): void {
    const pixelRatio = Math.min(window.devicePixelRatio, MOST_PIXELS);
    this.size = { width, height };
    this.stage.resize(width, height, pixelRatio);
    this.ink.resize(width, height, pixelRatio);
    if (this.isWaiting && this.goal) this.glideTo(this.directionOf(this.goal));
  }

  setPlace(place: Place): void {
    this.place = place;
    const { catalog } = this.overhead ?? {};
    this.overhead?.close();
    this.overhead = catalog ? new Overhead(catalog, place) : null;
    if (this.sensors) this.sensors.declination = magneticDeclination(place.lat, place.lon, new Date());
    this.refreshSky(new Date());
    if (this.goal) this.goal = findGoal(this.goal.id, place, this.parts.stars, new Date());
  }

  setCatalog(catalog: Catalog): void {
    this.overhead?.close();
    // The app keeps those that have a model of their own on another list
    const others = SATELLITE_REGISTRY.flatMap(({ noradId, name, category }): CatalogEntry[] => {
      const orbit = NAMED.has(noradId) ? null : getTLE(noradId);
      return orbit ? [{ noradId, name, category, line1: orbit.line1, line2: orbit.line2 }] : [];
    });
    this.overhead = new Overhead({ ...catalog, entries: [...catalog.entries, ...others] }, this.place);
  }

  /** The visitor has left the start page. */
  begin(): void {
    this.isWaiting = false;
    this.lookFor(firstGoal(this.place, this.parts.stars, new Date(), this.sunElevation));
  }

  /** From now on the picture goes where the phone points, as soon as that says something. */
  followPhone(): void {
    this.sensors ??= new PhoneSensors(magneticDeclination(this.place.lat, this.place.lon, new Date()));
    this.isFree = false;
  }

  /** @param id null to look for nothing */
  lookFor(id: string | null): void {
    this.goal = id ? findGoal(id, this.place, this.parts.stars, new Date()) : null;
    this.wasFound = false;
    this.pinned = null;
    this.goesAlong = !!this.goal && this.isByHand;
    if (this.goesAlong) this.glideTo(this.directionOf(this.goal!));
    this.clocks.words = 0;
  }

  /** A finger or a mouse has moved by so many pixels. */
  drag(dx: number, dy: number): void {
    const focal = this.size.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.lens / 2));
    const { elevation } = spotOf(ahead.set(0, 0, -1).applyQuaternion(this.shown));
    const perPixel = THREE.MathUtils.radToDeg(1 / focal);
    const sideways = (dx * perPixel) / Math.max(0.25, Math.cos(THREE.MathUtils.degToRad(elevation)));
    if (this.isLiningUp && this.sensors) {
      this.sensors.correction -= sideways;
      return;
    }
    if (!this.isByHand) this.takeOver();
    this.goesAlong = false;
    this.hand.azimuth -= sideways;
    this.hand.elevation = Math.max(-HIGHEST_LOOK, Math.min(HIGHEST_LOOK, this.hand.elevation + dy * perPixel));
    this.hand.seconds = HAND_SECONDS;
  }

  zoomBy(factor: number): void {
    if (!this.hasCamera) this.zoom = Math.max(NEAREST, Math.min(WIDEST, this.zoom / factor));
  }

  /** Something on the screen was touched. */
  tap(x: number, y: number): void {
    const spot = { x: 0, y: 0 };
    let nearest: { id: string; pixels: number } | null = null;
    const consider = (id: string, direction: THREE.Vector3, reach: number) => {
      if (direction.y < 0 || !this.eye.place(direction, spot)) return;
      const pixels = Math.hypot(spot.x - x, spot.y - y) / reach;
      if (pixels < 1 && (!nearest || pixels < nearest.pixels)) nearest = { id, pixels };
    };
    for (const { id, direction, kind } of [...this.bodies, ...this.stars, ...this.stations]) consider(id, direction, kind === 'star' ? TAP_REACH * 0.7 : TAP_REACH);
    if (this.showsSatellites) this.crowd.forEach((candidate, n) => consider(satelliteId(candidate), ahead.fromArray(this.stage.satellites, n * 3), TAP_REACH * 0.5));
    const id = (nearest as { id: string } | null)?.id ?? null;
    this.pinned = id;
    this.goesAlong = false;
    if (id && this.isByHand) {
      const thing = this.findAimed(id);
      if (thing) this.glideTo(thing.direction);
    }
    this.clocks.words = 0;
  }

  turnBy(azimuth: number, elevation: number): void {
    if (!this.isByHand) this.takeOver();
    this.goesAlong = false;
    this.hand = { azimuth: this.hand.azimuth + azimuth, elevation: Math.max(-HIGHEST_LOOK, Math.min(HIGHEST_LOOK, this.hand.elevation + elevation)), seconds: 0.15 };
  }

  forgetCorrection(): void {
    if (this.sensors) this.sensors.correction = 0;
  }

  close(): void {
    cancelAnimationFrame(this.frame);
    this.sensors?.close();
    this.overhead?.close();
    this.stage.close();
  }

  // ─── Where it looks ────────────────────────────────────────

  private get isByHand(): boolean {
    return this.isFree || !this.sensors?.isMoving;
  }

  /** The phone says how it is held, but not where north is. */
  private get isLost(): boolean {
    return !!this.sensors?.isMoving && !this.sensors.hasNorth;
  }

  private takeOver(): void {
    const { azimuth, elevation } = spotOf(ahead.set(0, 0, -1).applyQuaternion(this.shown));
    this.hand = { azimuth, elevation, seconds: HAND_SECONDS };
    Object.assign(this.turned, { azimuth, elevation });
    this.isFree = true;
  }

  private glideTo(direction: THREE.Vector3 | null): void {
    if (!direction) return;
    let { azimuth, elevation } = spotOf(direction);
    if (this.isWaiting) {
      // The words of the start page stand at the bottom of a phone and at the left of a wide screen
      const { width, height } = this.size;
      if (height > width) elevation -= this.lens * ASIDE;
      else azimuth -= Math.min(this.lens * (width / height), WIDE_ON_COMPUTERS) * ASIDE;
    }
    // The short way round
    const from = this.hand.azimuth;
    this.hand = { azimuth: from + ((((azimuth - from + 180) % 360) + 360) % 360) - 180, elevation: Math.max(this.isWaiting ? 0 : LOWEST_GLIDE, elevation), seconds: GLIDE_SECONDS };
  }

  private get lens(): number {
    const { width, height } = this.size;
    if (this.hasCamera) return lensFor(width, height, VIDEO_LONG_SIDE);
    const wide = lensFor(width, height, width > 1000 ? WIDE_ON_COMPUTERS : WIDE);
    return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(wide / 2)) * this.zoom));
  }

  private directionOf(goal: Goal): THREE.Vector3 | null {
    return goal.meetingPoint ?? this.findAimed(goal.id)?.direction ?? null;
  }

  // ─── The sky ───────────────────────────────────────────────

  private refreshSky(now: Date): void {
    this.sky = new LocalSky(this.place, now);
    starsToGround(this.sky, this.toGround);
    this.bodies = bodiesIn(this.sky);
    this.stars = starsIn(this.sky, this.parts.stars);
    this.stations = stationsIn(this.sky);
    this.brighten();
  }

  /** The light of the sky follows the Sun. */
  private brighten(): void {
    const sun = this.bodies.find(({ kind }) => kind === 'sun')!;
    this.sunElevation = sun.elevation;
    this.stage.setSky(this.toGround, sun.direction, sun.elevation);
  }

  private get starlight(): number {
    return this.hasCamera ? 1 : Math.max(0.4, starsShown(this.sunElevation));
  }

  private moveSky(now: Date, seconds: number): void {
    const { clocks } = this;
    clocks.sky -= seconds;
    clocks.bodies -= seconds;
    clocks.moon -= seconds;
    if (clocks.sky <= 0) {
      clocks.sky = SKY_EVERY;
      this.sky = new LocalSky(this.place, now);
      starsToGround(this.sky, this.toGround);
      if (clocks.bodies <= 0) {
        clocks.bodies = BODIES_EVERY;
        this.bodies = bodiesIn(this.sky);
        this.stars = starsIn(this.sky, this.parts.stars);
      }
      this.brighten();
    }
    if (clocks.moon <= 0) {
      clocks.moon = MOON_EVERY;
      const [sun, moon] = [this.bodies.find(({ kind }) => kind === 'sun')!, this.bodies.find(({ kind }) => kind === 'moon')!];
      paintMoon(this.ink.moonFace, this.parts.moonMap, this.sky, moon.direction, sun.direction, starsShown(this.sunElevation));
    }
    this.stations = stationsIn(new LocalSky(this.place, now));
  }

  private moveSatellites(now: Date): void {
    const { stage, overhead, crowd } = this;
    crowd.length = 0;
    if (overhead && this.showsSatellites) {
      overhead.advanceTo(now.getTime());
      const sky = new LocalSky(this.place, now);
      for (const candidate of overhead.candidates) {
        if (crowd.length === MOST_SHOWN) break;
        if (!overhead.look(candidate.index, sky, looked)) continue;
        stage.satellites.set(looked, crowd.length * 3);
        stage.satelliteLight[crowd.length] = candidate.isLit ? LIT : SHADED;
        crowd.push(candidate);
      }
    }
    stage.showSatellites(crowd.length);
  }

  // ─── What is meant ─────────────────────────────────────────

  private findAimed(id: string): Aimed | null {
    const thing = [...this.bodies, ...this.stars, ...this.stations].find(other => other.id === id);
    if (thing) return { id, kind: thing.kind, name: thing.name, direction: thing.direction, drift: null, candidate: null };
    const n = this.crowd.findIndex(candidate => satelliteId(candidate) === id);
    if (n < 0 || !this.overhead) return null;
    const candidate = this.crowd[n];
    return {
      id, kind: 'satellite', name: this.overhead.catalog.entries[candidate.index].name, candidate,
      direction: new THREE.Vector3().fromArray(this.stage.satellites, n * 3), drift: new THREE.Vector3(...candidate.drift),
    };
  }

  private takeAim(): void {
    const pinned = this.pinned && this.findAimed(this.pinned);
    if (pinned && pinned.direction.y > 0 && this.eye.place(pinned.direction, spot) && this.eye.holds(spot)) {
      this.aimed = pinned;
      return;
    }
    this.pinned = null;
    const near: Aim[] = [];
    const closer = Math.max(1, 1 / this.zoom); // zoomed in, the same finger's width is a smaller angle
    const areStarsHidden = this.sunElevation > DAY_FROM;
    const consider = (id: string, kind: Aim['kind'], direction: THREE.Vector3) => {
      if (direction.y < 0) return;
      const away = this.eye.awayFrom(direction);
      if (away < NEAR_ENOUGH) near.push({ id, kind, away: away * closer, isUnlikely: kind === 'satellite' || (kind === 'star' && areStarsHidden) });
    };
    for (const { id, kind, direction } of this.bodies) consider(id, kind, direction);
    for (const { id, kind, direction } of this.stars) consider(id, kind, direction);
    for (const { id, kind, direction } of this.stations) consider(id, kind, direction);
    this.crowd.forEach((candidate, n) => consider(satelliteId(candidate), 'satellite', ahead.fromArray(this.stage.satellites, n * 3)));
    const id = pickAimed(near, this.aimed?.id ?? null);
    this.aimed = id ? this.findAimed(id) : null;
  }

  private describeAimed(): Finding | null {
    const { aimed, overhead, sky } = this;
    if (!aimed) return null;
    if (!aimed.candidate) {
      const thing = [...this.bodies, ...this.stars, ...this.stations].find(({ id }) => id === aimed.id)!;
      return { id: aimed.id, noradId: aimed.kind === 'station' ? Number(aimed.id.split('-')[1]) : null, ...describe(thing, sky, this.parts.stars, this.sunElevation) };
    }
    const { index, isLit } = aimed.candidate;
    const entry: CatalogEntry = overhead!.catalog.entries[index];
    const distance = overhead!.look(index, sky, looked);
    const isDark = isSkyDark(this.place.lat, this.place.lon, sky.at);
    return { id: aimed.id, noradId: entry.noradId, ...describeSatellite(entry, distance, overhead!.heightOf(index) - EARTH_RADIUS, isLit, isDark) };
  }

  private listChoices(): Choice[] {
    const [stations, others] = [this.stations.slice(0, 1), this.bodies.filter(({ kind }) => kind !== 'sun')];
    const planets = others.filter(({ kind, magnitude }) => kind === 'planet' && magnitude! < 3).sort((a, b) => a.magnitude! - b.magnitude!);
    const moon = others.filter(({ kind }) => kind === 'moon');
    const stars = this.stars.filter(({ elevation }) => elevation > 5).slice(0, STARS_OFFERED);
    const choices = [...moon, ...planets, ...stars].map(({ id, name, elevation }) => ({ id, name, isUp: elevation > 0 }));
    return [...stations.map(({ id, name, elevation }) => ({ id, name, isUp: elevation > 0 })), ...choices.filter(({ isUp }) => isUp), ...choices.filter(({ isUp }) => !isUp)];
  }

  // ─── The words ─────────────────────────────────────────────

  private follow(now: Date): { direction: THREE.Vector3; bearing: number; away: number; text: string } | null {
    if (this.goal && now.getTime() > this.goal.until) this.goal = findGoal(this.goal.id, this.place, this.parts.stars, now);
    const reference = this.isLiningUp ? lineUpWith([...this.bodies, ...this.stars], this.sunElevation) : null;
    const direction = this.isLiningUp ? reference?.direction ?? null : this.goal && this.directionOf(this.goal);
    if (!direction) return null;
    const { away, bearing, text } = guideTo(direction, this.shown);
    if (!this.isLiningUp && this.goal && !this.goal.meetingPoint) {
      if (away < FOUND) this.wasFound = true;
      // It has been seen. A station moves on, so the arrow stays with it
      else if (this.wasFound && away > LET_GO && !this.goal.id.startsWith('station')) {
        this.goal = null;
        return null;
      }
    }
    return { direction, bearing, away, text };
  }

  private tell(guidance: ReturnType<Finder['follow']>, seconds: number): void {
    const { clocks, goal, sensors } = this;
    clocks.facts -= seconds;
    if (this.aimed?.id !== this.finding?.id || clocks.facts <= 0) {
      this.finding = this.describeAimed();
      clocks.facts = FACTS_EVERY;
    }
    clocks.words -= seconds;
    if (clocks.words > 0) return;
    clocks.words = WORDS_EVERY;
    this.findConstellation();
    const reference = this.isLiningUp ? lineUpWith([...this.bodies, ...this.stars], this.sunElevation) : null;
    const { azimuth, elevation } = spotOf(ahead.set(0, 0, -1).applyQuaternion(this.shown));
    const news: FinderNews = {
      finding: this.finding,
      constellation: this.constellation,
      goal: goal && { id: goal.id, name: goal.name, note: goal.note, text: guidance && !this.isByHand ? guidance.text : '', isFound: !!guidance && guidance.away < FOUND },
      choices: this.listChoices(),
      lineUp: reference?.name ?? null,
      compass: !sensors?.isMoving ? 'none' : this.isLost ? 'lost' : sensors.isUnsure ? 'unsure' : 'good',
      isFree: this.isByHand,
      azimuth: Math.round(azimuth) % 360,
      elevation: Math.round(elevation),
    };
    const written = JSON.stringify(news);
    if (written === this.lastNews) return;
    this.lastNews = written;
    this.onNews(news);
  }

  private findConstellation(): void {
    ahead.set(0, 0, -1).applyQuaternion(this.shown);
    this.constellation = ahead.y > 0.02 ? constellationAt(ahead, this.sky) : null;
  }

  // ─── Every picture ─────────────────────────────────────────

  private readonly tick = (time: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const seconds = Math.min(0.1, (time - this.lastTime) / 1000);
    this.lastTime = time;
    const now = new Date();
    if (this.wasByHand && !this.isByHand) this.wasFound = false; // the phone still has to be turned there
    this.wasByHand = this.isByHand;
    if (this.isWaiting) this.hand.azimuth += DRIFT_BY * seconds;
    else if (this.goesAlong && this.isByHand && this.goal?.id.startsWith('station')) this.glideTo(this.directionOf(this.goal));
    if (this.isByHand) {
      const share = 1 - Math.exp(-seconds / this.hand.seconds);
      this.turned.azimuth += (this.hand.azimuth - this.turned.azimuth) * share;
      this.turned.elevation += (this.hand.elevation - this.turned.elevation) * share;
      turnTo(this.turned.azimuth, this.turned.elevation, this.shown);
    } else {
      followTurn(this.shown, this.sensors!.turn, seconds);
    }
    this.moveSky(now, seconds);
    this.moveSatellites(now);
    this.eye.set(this.shown, this.lens, this.size.width, this.size.height);
    this.takeAim();
    const guidance = this.follow(now);
    this.stage.draw(this.shown, this.lens, this.hasCamera);
    this.ink.draw({
      turn: this.shown, lens: this.lens, starsToGround: this.toGround, bodies: this.bodies, stars: this.stars, stations: this.stations,
      isWaiting: this.isWaiting || this.isLost, isRed: this.isRed, starlight: this.starlight, aimed: this.isLiningUp ? null : this.aimed, constellation: this.constellation,
      target: this.isByHand || this.isLiningUp ? null : guidance, pass: this.isLiningUp ? null : this.goal?.pass ?? null, seconds,
    });
    this.tell(guidance, seconds);
  };
}

const LOWEST_GLIDE = 3; // degrees: still near enough to what stands on the horizon
const ASIDE = 0.25; // of the screen
const NEAR_ENOUGH = 9; // degrees
const DAY_FROM = -4; // height of the Sun
/** Behind the words of the start page the sky turns slowly, degrees a second. */
const DRIFT_BY = 0.8;
const satelliteId = ({ index }: Candidate): string => `satellite-${index}`;
const ahead = new THREE.Vector3();
const looked: Vec3 = [0, 0, 0];
const spot = { x: 0, y: 0 };
