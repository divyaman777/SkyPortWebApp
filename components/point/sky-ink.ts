/**
 * sky-ink.ts
 *
 * Names and lines on top of the sky: the horizon with its directions, the
 * constellations, planets, the Moon, the path of the space station, and the ring
 * that closes around whatever the phone points at.
 */

import * as THREE from 'three';
import { clockTime } from '@/lib/clock-words';
import { officialName } from '@/lib/point/constellations';
import { Eyepiece, type Spot } from '@/lib/point/eyepiece';
import { towards } from '@/lib/point/phone-pose';
import type { Thing } from '@/lib/point/things';
import type { Pass } from '@/lib/tonight/evening';
import type { SkyFigures } from '@/lib/tonight/sky-things';
import { starDirection } from '@/lib/tonight/evening';

type Ink = CanvasRenderingContext2D;

const [WHITE, CYAN, HALO] = ['#f2f6fa', '#5fe0ff', 'rgba(2, 6, 14, 0.55)'];
const PLANET_TINTS: Record<string, string> = {
  Mercury: '#d9cdbd', Venus: '#fff4d6', Mars: '#ff9d6e', Jupiter: '#ffe0b5', Saturn: '#f3dc9f', Uranus: '#b5ecf2', Neptune: '#9db8ff',
};
const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** Everything that changes from one picture to the next. Directions are on ground axes. */
export interface InkScene {
  turn: THREE.Quaternion;
  lens: number;
  starsToGround: THREE.Matrix4;
  /** The Sun, the Moon and the planets. */
  bodies: Thing[];
  stars: Thing[];
  stations: Thing[];
  /** How well stars can be drawn: 0.3 by day to 1. */
  starlight: number;
  aimed: { id: string; direction: THREE.Vector3; kind: Thing['kind']; name: string; drift: THREE.Vector3 | null } | null;
  /** The constellation in the middle of the screen. */
  constellation: string | null;
  target: { direction: THREE.Vector3; bearing: number; away: number } | null;
  pass: Pass | null;
  /** Nobody points at anything yet: no ring and no arrow. */
  isWaiting: boolean;
  /** Seen through red light, in which only white is bright. */
  isRed: boolean;
  seconds: number;
}

interface Figure { name: string; rank: number; at: THREE.Vector3; lines: THREE.Vector3[][] }

const onStars = (ra: number, dec: number): THREE.Vector3 => new THREE.Vector3(...starDirection(ra, dec));

function readFigures({ figures }: SkyFigures): Figure[] {
  return figures.map(([name, rank, at, lines]) => ({
    name: officialName(name), rank, at: onStars(...at),
    lines: lines.map(line => Array.from({ length: line.length / 2 }, (_, k) => onStars(line[2 * k], line[2 * k + 1]))),
  }));
}

const RING = 30; // pixels
const CLEAR = 22; // around the middle
const HEADING = { width: 150, height: 70 }; // the direction, in the top left corner (app/(app)/point.css)
const [LOCKS_IN, LETS_GO] = [0.09, 0.16]; // seconds
const ARROW_AT = 74; // pixels from the middle

export class SkyInk {
  /** The Moon, painted by moon-face.ts. */
  readonly moonFace = document.createElement('canvas');
  private readonly ink: Ink;
  private readonly figures: Figure[];
  private readonly eye = new Eyepiece();
  private readonly starEye = new Eyepiece();
  private pixelRatio = 1;
  /** What a phone's camera cuts off at the top. */
  private notch = 0;
  private readonly taken: [number, number, number, number][] = [];
  private readonly ring = { x: 0, y: 0, radius: RING, lock: 0 };
  private arrowShown = 0;
  /** Of the station, its path and the arrow. */
  private accent = CYAN;

  constructor(private readonly canvas: HTMLCanvasElement, figures: SkyFigures, private readonly font: string) {
    this.ink = canvas.getContext('2d')!;
    this.figures = readFigures(figures);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.pixelRatio = pixelRatio;
    this.notch = parseFloat(getComputedStyle(this.canvas).getPropertyValue('--point-top')) || 0;
    Object.assign(this.canvas, { width: Math.round(width * pixelRatio), height: Math.round(height * pixelRatio) });
    Object.assign(this.ring, { x: width / 2, y: height / 2 });
    Object.assign(this.eye, { width, height });
  }

  draw(scene: InkScene): void {
    const { ink, eye, starEye, pixelRatio } = this;
    const { width, height } = eye;
    eye.set(scene.turn, scene.lens, width, height);
    eye.on(scene.starsToGround, starEye);
    this.accent = scene.isRed ? WHITE : CYAN;
    ink.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ink.clearRect(0, 0, width, height);
    Object.assign(ink, { lineCap: 'round', lineJoin: 'round', textAlign: 'center', textBaseline: 'middle' });
    this.taken.length = 0;
    // The middle belongs to what is aimed at
    this.taken.push([width / 2 - CLEAR, height / 2 - CLEAR, width / 2 + CLEAR, height / 2 + CLEAR]);
    if (!scene.isWaiting) this.taken.push([0, 0, HEADING.width, this.notch + HEADING.height]);
    this.drawHorizon();
    this.drawFigures(scene);
    if (scene.pass) this.drawPass(scene.pass);
    this.drawBodies(scene);
    this.drawStations(scene);
    this.nameStars(scene);
    this.nameFigures(scene);
    if (!scene.isWaiting) {
      this.drawRing(scene);
      this.drawArrow(scene);
    }
    ink.globalAlpha = 1;
  }

  // ─── Words ─────────────────────────────────────────────────

  private write(text: string, x: number, y: number, size: number, tint: string, strength: number, weight = 400): void {
    const { ink } = this;
    ink.font = `${weight} ${size}px ${this.font}`;
    ink.globalAlpha = strength;
    ink.strokeStyle = HALO;
    ink.lineWidth = 3;
    ink.strokeText(text, x, y);
    ink.fillStyle = tint;
    ink.fillText(text, x, y);
  }

  /** Writes only where nothing else has been written. */
  private writeIfFree(text: string, x: number, y: number, size: number, tint: string, strength: number, weight = 400): void {
    this.ink.font = `${weight} ${size}px ${this.font}`;
    const half = this.ink.measureText(text).width / 2 + 4;
    const box: [number, number, number, number] = [x - half, y - size * 0.65, x + half, y + size * 0.65];
    if (this.taken.some(([left, top, right, bottom]) => box[0] < right && box[2] > left && box[1] < bottom && box[3] > top)) return;
    this.taken.push(box);
    this.write(text, x, y, size, tint, strength, weight);
  }

  // ─── The ground ────────────────────────────────────────────

  private drawHorizon(): void {
    const { ink, eye } = this;
    ink.strokeStyle = WHITE;
    ink.lineWidth = 1;
    ink.globalAlpha = 0.34;
    this.trace(Array.from({ length: 121 }, (_, k) => towards(k * 3, 0, new THREE.Vector3())));
    for (let azimuth = 0; azimuth < 360; azimuth += 5) {
      if (!eye.place(towards(azimuth, 0, direction), spot) || !eye.holds(spot, 40)) continue;
      const lean = eye.leanAt(direction);
      const isNamed = azimuth % 45 === 0;
      ink.save();
      ink.translate(spot.x, spot.y);
      ink.rotate(lean);
      ink.globalAlpha = isNamed ? 0.8 : 0.34;
      ink.beginPath();
      ink.moveTo(0, 0);
      ink.lineTo(0, isNamed ? 9 : azimuth % 15 === 0 ? 7 : 4);
      ink.stroke();
      if (isNamed) this.write(DIRECTIONS[azimuth / 45], 0, 25, azimuth % 90 === 0 ? 21 : 14, WHITE, azimuth % 90 === 0 ? 0.95 : 0.7, 500);
      ink.restore();
    }
  }

  /** A line through directions on ground axes. */
  private trace(line: THREE.Vector3[]): void {
    const { ink, eye } = this;
    ink.beginPath();
    let isDown = false;
    for (const point of line) {
      const isSeen = eye.place(point, spot) && eye.holds(spot, eye.width);
      if (isSeen && isDown) ink.lineTo(spot.x, spot.y);
      else if (isSeen) ink.moveTo(spot.x, spot.y);
      isDown = isSeen;
    }
    ink.stroke();
  }

  // ─── Constellations ────────────────────────────────────────

  private drawFigures({ starsToGround, starlight, constellation }: InkScene): void {
    const { ink, starEye } = this;
    // The height of a direction on star axes: the middle row of the turn
    const [a, b, c] = [starsToGround.elements[1], starsToGround.elements[5], starsToGround.elements[9]];
    const heightOf = (v: THREE.Vector3) => v.x * a + v.y * b + v.z * c;
    ink.strokeStyle = '#9fc4ff';
    for (const isChosen of [false, true]) {
      ink.lineWidth = isChosen ? 1.6 : 1;
      ink.globalAlpha = (isChosen ? 0.85 : 0.3) * starlight;
      ink.beginPath();
      for (const { name, lines } of this.figures) {
        if ((name === constellation) !== isChosen) continue;
        for (const line of lines) {
          for (let k = 1; k < line.length; k++) {
            const [from, to] = [line[k - 1], line[k]];
            const [low, high] = [heightOf(from), heightOf(to)];
            if (low < 0 && high < 0) continue;
            // Cut off at the horizon
            const start = low < 0 ? cut.lerpVectors(from, to, low / (low - high)) : from;
            const end = high < 0 ? cut.lerpVectors(to, from, high / (high - low)) : to;
            if (!starEye.place(start, spot) || !starEye.place(end, other)) continue;
            if (!starEye.holds(spot, 60) && !starEye.holds(other, 60)) continue;
            const gap = 5 / Math.max(12, Math.hypot(other.x - spot.x, other.y - spot.y)); // lines end short of the stars
            ink.moveTo(spot.x + (other.x - spot.x) * gap, spot.y + (other.y - spot.y) * gap);
            ink.lineTo(other.x + (spot.x - other.x) * gap, other.y + (spot.y - other.y) * gap);
          }
        }
      }
      ink.stroke();
    }
  }

  private nameFigures({ starsToGround, starlight, constellation, lens }: InkScene): void {
    const [a, b, c] = [starsToGround.elements[1], starsToGround.elements[5], starsToGround.elements[9]];
    const faintest = lens > 45 ? 2 : 3;
    const { starEye } = this;
    for (const { name, rank, at } of this.figures) {
      const isChosen = name === constellation;
      if ((!isChosen && rank > faintest) || at.x * a + at.y * b + at.z * c < 0.03) continue;
      if (!starEye.place(at, spot) || !starEye.holds(spot)) continue;
      this.writeIfFree(name, spot.x, spot.y, isChosen ? 17 : 14, '#bcd6ff', (isChosen ? 1 : 0.55) * starlight);
    }
  }

  private nameStars({ stars, starlight, lens }: InkScene): void {
    const faintest = lens > 45 ? 1.7 : lens > 28 ? 2.6 : 4;
    for (const { name, magnitude, direction: at, elevation } of stars) {
      if (magnitude! > faintest || elevation < 1 || !this.eye.place(at, spot) || !this.eye.holds(spot)) continue;
      this.writeIfFree(name, spot.x, spot.y + 14, 13, WHITE, 0.85 * starlight);
    }
  }

  // ─── The Sun, the Moon and the planets ─────────────────────

  private drawBodies({ bodies, aimed }: InkScene): void {
    const { ink, eye } = this;
    for (const { id, kind, name, direction: at, elevation, magnitude } of bodies) {
      if (elevation < -0.6 || !eye.place(at, spot) || !eye.holds(spot, 60)) continue;
      const { x, y } = spot;
      const below = id === aimed?.id ? this.ring.radius + 13 : 0; // clear of the ring
      if (kind === 'moon') {
        const size = moonSize(eye.focal);
        ink.save();
        ink.globalAlpha = 1;
        ink.translate(x, y);
        ink.rotate(eye.leanAt(at));
        ink.drawImage(this.moonFace, -size / 2, -size / 2, size, size);
        ink.restore();
        this.writeIfFree(name, x, y + Math.max(below, size / 2 + 13), 16, WHITE, 1, 500);
      } else if (kind === 'sun') {
        this.glow(x, y, SUN_RADIUS, '#fffdf2', '#ffd98a');
        this.writeIfFree(name, x, y + 38, 16, WHITE, 1, 500);
      } else {
        const radius = Math.max(1.6, 4.4 - 0.55 * (magnitude! + 1.5));
        const tint = PLANET_TINTS[name] ?? WHITE;
        this.glow(x, y, radius, tint, tint);
        this.writeIfFree(name, x, y + Math.max(below, radius + 13), 15, tint, 1, 500);
      }
    }
  }

  private glow(x: number, y: number, radius: number, middle: string, halo: string): void {
    const { ink } = this;
    const reach = radius * 4.5;
    const light = ink.createRadialGradient(x, y, 0, x, y, reach);
    light.addColorStop(0, middle);
    light.addColorStop(0.17, middle);
    light.addColorStop(0.3, `${halo}40`);
    light.addColorStop(1, `${halo}00`);
    ink.globalAlpha = 1;
    ink.fillStyle = light;
    ink.beginPath();
    ink.arc(x, y, reach, 0, 2 * Math.PI);
    ink.fill();
  }

  // ─── Space stations ────────────────────────────────────────

  private drawStations({ stations, aimed }: InkScene): void {
    const { ink, eye } = this;
    for (const { id, name, direction: at, elevation } of stations) {
      if (elevation < 0 || !eye.place(at, spot) || !eye.holds(spot, 60)) continue;
      ink.save();
      ink.translate(spot.x, spot.y);
      ink.globalAlpha = 1;
      drawCraft(ink, this.accent);
      ink.restore();
      this.writeIfFree(name, spot.x, spot.y + (id === aimed?.id ? this.ring.radius + 13 : 24), 15, this.accent, 1, 500);
    }
  }

  /** The way of the station across the sky the next time it can be seen. */
  private drawPass({ track, first, highest, last }: Pass): void {
    const { ink, eye } = this;
    const line = track.map(({ azimuth, elevation }) => towards(azimuth, elevation));
    const [from, to] = [track.indexOf(first), track.indexOf(last)];
    ink.strokeStyle = this.accent;
    ink.globalAlpha = 0.6;
    ink.lineWidth = 1.5;
    ink.setLineDash([2, 7]);
    this.trace(line);
    ink.setLineDash([]);
    ink.globalAlpha = 0.95;
    ink.lineWidth = 2.5;
    this.trace(line.slice(from, to + 1));
    const marks = [[first, 'Appears'], [highest, 'Highest'], [last, 'Gone']] as const;
    for (const [point, word] of marks) {
      if (point === highest && (highest === first || highest === last)) continue;
      if (!eye.place(towards(point.azimuth, point.elevation, direction), spot) || !eye.holds(spot, 20)) continue;
      ink.globalAlpha = 1;
      ink.fillStyle = this.accent;
      ink.beginPath();
      ink.arc(spot.x, spot.y, 4.5, 0, 2 * Math.PI);
      ink.fill();
      this.writeIfFree(`${word} ${clockTime(point.at)}`, spot.x, spot.y - 17, 14, this.accent, 1, 500);
    }
  }

  // ─── The middle of the screen ──────────────────────────────

  /** A thin ring that jumps to what is meant and closes around it. */
  private drawRing({ aimed, seconds }: InkScene): void {
    const { ink, eye, ring } = this;
    const { width, height } = eye;
    const isOn = !!aimed && eye.place(aimed.direction, spot);
    const goal = isOn ? { x: spot.x, y: spot.y, radius: aimed.kind === 'moon' ? moonSize(eye.focal) / 2 + 9 : aimed.kind === 'satellite' ? 15 : 22 } : { x: width / 2, y: height / 2, radius: RING };
    const share = 1 - Math.exp(-seconds / (isOn ? LOCKS_IN : LETS_GO));
    ring.x += (goal.x - ring.x) * share;
    ring.y += (goal.y - ring.y) * share;
    ring.radius += (goal.radius - ring.radius) * share;
    ring.lock += (Number(isOn) - ring.lock) * share;

    ink.strokeStyle = WHITE;
    ink.lineWidth = 1.5 + ring.lock * 0.8;
    ink.globalAlpha = 0.6 + 0.4 * ring.lock;
    const gap = 0.5 * (1 - ring.lock); // open while it looks for something
    ink.beginPath();
    for (let quarter = 0; quarter < 4; quarter++) {
      const from = quarter * (Math.PI / 2) + Math.PI / 4 + gap / 2;
      ink.moveTo(ring.x + Math.cos(from) * ring.radius, ring.y + Math.sin(from) * ring.radius);
      ink.arc(ring.x, ring.y, ring.radius, from, from + Math.PI / 2 - gap);
    }
    ink.stroke();
    if (aimed?.drift && isOn) this.drawDrift(aimed.direction, aimed.drift);
    if (isOn && (aimed.kind === 'satellite')) this.write(aimed.name, ring.x, ring.y + ring.radius + 14, 14, WHITE, ring.lock, 500);
  }

  /** Where a satellite will be in the next half a minute. */
  private drawDrift(from: THREE.Vector3, drift: THREE.Vector3): void {
    const { ink, eye } = this;
    const radius = this.ring.radius + 3;
    if (!eye.place(cut.copy(from).addScaledVector(drift, DRIFT_SECONDS).normalize(), other) || !eye.place(from, spot)) return;
    const [dx, dy] = [other.x - spot.x, other.y - spot.y];
    const length = Math.hypot(dx, dy);
    if (length < radius + 8) return; // it stands still over the ground
    ink.globalAlpha = 0.75;
    ink.lineWidth = 1.5;
    ink.setLineDash([1, 6]);
    ink.beginPath();
    ink.moveTo(spot.x + (dx / length) * radius, spot.y + (dy / length) * radius);
    ink.lineTo(other.x, other.y);
    ink.stroke();
    ink.setLineDash([]);
  }

  /** Points the way to what the visitor looks for. */
  private drawArrow({ target, seconds }: InkScene): void {
    const { ink, eye: { width, height } } = this;
    const isNeeded = !!target && target.away > 7;
    this.arrowShown += (Number(isNeeded) - this.arrowShown) * (1 - Math.exp(-seconds / 0.12));
    if (!target || this.arrowShown < 0.02) return;
    ink.save();
    ink.translate(width / 2, height / 2);
    ink.rotate(-target.bearing);
    ink.translate(ARROW_AT, 0);
    ink.globalAlpha = this.arrowShown;
    ink.beginPath();
    ink.moveTo(19, 0);
    ink.lineTo(-12, -17);
    ink.lineTo(-4.5, 0);
    ink.lineTo(-12, 17);
    ink.closePath();
    ink.strokeStyle = HALO;
    ink.lineWidth = 5;
    ink.stroke();
    ink.fillStyle = this.accent;
    ink.fill();
    ink.restore();
  }
}

const DRIFT_SECONDS = 30;
const direction = new THREE.Vector3(), cut = new THREE.Vector3();
const spot: Spot = { x: 0, y: 0 }, other: Spot = { x: 0, y: 0 };

const SUN_RADIUS = 13; // pixels
const MOON_DEGREES = 0.52;
/** Larger than it is, as it seems to the eye, until the picture is zoomed in so far that its true size is larger still. */
const moonSize = (focal: number): number => Math.max(34, focal * THREE.MathUtils.degToRad(MOON_DEGREES));

/** Two pairs of solar wings on a beam. */
function drawCraft(ink: Ink, tint: string): void {
  ink.beginPath();
  ink.moveTo(-11, 0);
  ink.lineTo(11, 0);
  ink.lineWidth = 1.6;
  ink.strokeStyle = tint;
  ink.stroke();
  ink.fillStyle = tint;
  for (const x of [-10.5, -6, 3.4, 7.9]) {
    ink.fillRect(x, -7.5, 2.6, 6);
    ink.fillRect(x, 1.5, 2.6, 6);
  }
  ink.beginPath();
  ink.arc(0, 0, 2.6, 0, 2 * Math.PI);
  ink.fill();
}
