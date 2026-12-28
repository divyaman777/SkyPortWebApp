/**
 * readout-words.ts
 *
 * The readouts of Flight 16 as words: which numbers matter at a moment, with
 * their units, and which events come next. "≈" marks what rests on weights,
 * tank loads or a hull shape that nobody has published.
 */

import type { FlightData, FlightEvent, Stage } from './flight';
import type { Numbers, Readouts } from './readouts';

/** `unit` null: words that take the whole width of the row. */
export interface Reading { label: string; value: string; unit: string | null }

/** The three parts of the flight, each with its own scale on the curve and on the map. */
export type Leg = 'ascent' | 'orbit' | 'entry';
const BEFORE_ENTRY = 300; // seconds

export function legAt(mission: number, { insertionStart, entry }: FlightData['times']): Leg {
  if (mission < insertionStart - BEFORE_ENTRY) return 'ascent';
  return mission < entry - BEFORE_ENTRY ? 'orbit' : 'entry';
}

// ─── Numbers ─────────────────────────────────────────────────

const NOTHING = '—';
const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const signed = (value: string, isNegative: boolean): string => (isNegative ? `−${value}` : `+${value}`);

export const wholeWords = (value: number): string => (Math.round(value) < 0 ? `−${grouped.format(-value)}` : grouped.format(value));
/** Whole, and at most three digits: an estimate deserves no more. */
export const roughWords = (value: number): string => grouped.format(Number(Math.max(0, value).toPrecision(3)));
export const speedWords = (metresPerSecond: number): string => grouped.format(Math.round((metresPerSecond * 3.6) / 5) * 5);
/** Two decimals for small numbers, one for larger ones. */
const fineWords = (value: number): string => value.toFixed(value < 9.995 ? 2 : 1);

export function heightWords(metres: number): { value: string; unit: string } {
  if (metres < 950) return { value: grouped.format(Math.max(0, metres)), unit: 'm' };
  return { value: (metres / 1000).toFixed(metres < 99_950 ? 1 : 0), unit: 'km' };
}

function distanceWords(metres: number): Words {
  return metres < 99_950 ? heightWords(metres) : { value: grouped.format(metres / 1000), unit: 'km' };
}

function climbWords(metresPerSecond: number): string {
  const size = Math.abs(metresPerSecond);
  if (size < 0.05) return '0';
  return signed(size < 9.95 ? size.toFixed(1) : grouped.format(size), metresPerSecond < 0);
}

const angleWords = (degrees: number | null): string => (degrees === null ? NOTHING : degrees.toFixed(1).replace(/^-(0\.0)$/, '$1').replace('-', '−'));
const thrustWords = (newtons: number): string => (newtons === 0 ? '0' : (newtons / 1e6).toFixed(newtons < 19.95e6 ? 1 : 0));
const about = (words: string): string => `≈ ${words}`;
export const placeWords = ({ lat, lon }: Pick<Numbers, 'lat' | 'lon'>): string =>
  `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'S' : 'N'}  ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'W' : 'E'}`;

const KELVIN = 273.15;
/** Air this high no longer pushes on anything. */
const ORBIT_FROM = 100_000;

interface Instant extends Numbers { readouts: Readouts; stage: Stage; mission: number; rings: string }
type Words = Pick<Reading, 'value' | 'unit'>;
type Row = [label: string, words: (now: Instant) => Words];

const inUnit = (unit: string | null, words: (now: Instant) => string): Row[1] => now => ({ value: words(now), unit });

const CLIMB: Row = ['Vertical speed', inUnit('m/s', ({ climb }) => climbWords(climb))];
const DISTANCE: Row = ['Distance to pad', ({ distance }) => distanceWords(distance)];
const MACH: Row = ['Mach number', inUnit('', ({ mach }) => (mach === null ? NOTHING : fineWords(mach)))];
const PUSH: Row = ['Dynamic pressure', inUnit('kPa', ({ push }) => fineWords(push / 1000))];
const FELT: Row = ['Felt acceleration', inUnit('g', ({ felt }) => fineWords(felt))];
const PATH: Row = ['Flight path angle', inUnit('°', ({ pathAngle }) => angleWords(pathAngle))];
const ATTACK: Row = ['Angle of attack', inUnit('°', ({ attack }) => angleWords(attack))];
const THRUST: Row = ['Thrust', inUnit('MN', ({ thrust }) => thrustWords(thrust))];
const RINGS: Row = ['Engines by ring', inUnit(null, ({ rings }) => rings)];
const MASS: Row = ['Mass', inUnit('t', ({ mass }) => (mass === null ? NOTHING : about(roughWords(mass))))];
const PLACE: Row = ['Position', inUnit(null, placeWords)];
const ORBITAL_SPEED: Row = ['Orbital speed', inUnit('km/h', ({ orbitalSpeed }) => speedWords(orbitalSpeed))];
const PERIGEE: Row = ['Perigee', inUnit('km', ({ readouts, mission }) => wholeWords(readouts.orbitAt(mission).perigee / 1000))];
const APOGEE: Row = ['Apogee', inUnit('km', ({ readouts, mission }) => wholeWords(readouts.orbitAt(mission).apogee / 1000))];
const INCLINATION: Row = ['Inclination', inUnit('°', ({ readouts, mission }) => readouts.orbitAt(mission).inclination.toFixed(1))];
const PERIOD: Row = ['Period', inUnit('min', ({ readouts, mission }) => (readouts.orbitAt(mission).period / 60).toFixed(1))];
const TRIP: Row = ['Orbit', ({ readouts, mission }) => {
  const all = Math.round(readouts.tripsAt(readouts.flight.data.times.shipCatch));
  return { value: `${Math.min(all, Math.floor(readouts.tripsAt(mission)) + 1)} of ${all}`, unit: null };
}];
const LIGHT: Row = ['Light', inUnit(null, ({ readouts, stage, mission }) => {
  const share = readouts.sunlightAt(stage, mission);
  return share === 1 ? 'Day' : share === 0 ? 'Night' : 'Twilight';
})];
const HEAT: Row = ['Heat flux', inUnit('kW/m²', ({ heat }) => about(roughWords(heat / 1000)))];
const GLOW: Row = ['Tile temperature', inUnit('°C', ({ glow }) => about(roughWords(glow - KELVIN)))];

const IN_AIR: Row[] = [CLIMB, DISTANCE, MACH, PUSH, FELT, PATH, ATTACK, THRUST, RINGS, MASS, PLACE];
const IN_ORBIT: Row[] = [ORBITAL_SPEED, PERIGEE, APOGEE, INCLINATION, PERIOD, TRIP, LIGHT, FELT, THRUST, DISTANCE, PLACE];
const IN_FIRE: Row[] = [CLIMB, DISTANCE, MACH, PUSH, FELT, PATH, ATTACK, HEAT, GLOW, MASS, PLACE];
export const ROW_COUNT = IN_AIR.length;

const WEIGHTS_NOTE = '≈ estimate: SpaceX has not published the weights.';
const HEAT_NOTE = '≈ estimate: Sutton–Graves for a nose of 4.5 m radius, and a black tile (emissivity 0.9) that radiates all of it away.';

export interface Board { rows: Reading[]; note: string }

/** @param rings engines that burn in each ring, from the middle outwards */
export function boardAt(readouts: Readouts, stage: Stage, mission: number, rings: readonly number[]): Board {
  const numbers = readouts.numbersOf(stage, mission);
  const { entry, transonic } = readouts.flight.data.times;
  const isInFire = stage === 'ship' && mission >= entry && mission < transonic;
  const isInOrbit = stage === 'ship' && !isInFire && numbers.height > ORBIT_FROM;
  const now: Instant = { ...numbers, readouts, stage, mission, rings: rings.join(' + ') };
  return {
    rows: (isInFire ? IN_FIRE : isInOrbit ? IN_ORBIT : IN_AIR).map(([label, words]) => ({ label, ...words(now) })),
    note: isInFire ? HEAT_NOTE : isInOrbit ? '' : WEIGHTS_NOTE,
  };
}

// ─── Events ──────────────────────────────────────────────────

const EVENTS: [FlightEvent, string][] = [
  ['flightDirectorGo', 'Go for launch'], ['waterOn', 'Water on'], ['engineStart', 'Engine start'], ['liftoff', 'Liftoff'], ['maxQ', 'Max Q'],
  ['meco', '28 engines off'], ['hotStaging', 'Hot staging'], ['boostbackStart', 'Boostback burn'], ['boostbackEnd', 'Boostback ends'],
  ['boosterLandingBurn', 'Booster landing burn'], ['boosterCatch', 'Booster catch'], ['seco', 'Ship engines off'], ['insertionStart', 'Orbit insertion burn'],
  ['insertionEnd', 'In orbit'], ['deployStart', 'First satellite out'], ['deployEnd', 'Last satellite out'], ['deorbitStart', 'Deorbit burn'],
  ['entry', 'Entry into the air'], ['transonic', 'Transonic'], ['subsonic', 'Subsonic'], ['shipLandingBurn', 'Ship landing burn'],
  ['shipFlip', 'Landing flip'], ['shipCatch', 'Ship catch'],
];

export interface Event { name: string; at: number; state: 'done' | 'next' | 'later' }

/** `count` events in order: the last one that has happened, the next, and those after it. */
export function eventsAround(mission: number, times: FlightData['times'], count: number): Event[] {
  const next = EVENTS.findIndex(([id]) => times[id] > mission);
  const following = next < 0 ? EVENTS.length : next;
  const first = Math.max(0, Math.min(following - 1, EVENTS.length - count));
  return EVENTS.slice(first, first + count).map(([id, name], k) => ({
    name, at: times[id], state: first + k < following ? 'done' : first + k === following ? 'next' : 'later',
  }));
}

/** "00:21", "20:19:35": what is missing until an event, never less than what the clock says. */
export function countdownWords(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const parts = [Math.floor(whole / 60) % 60, whole % 60];
  if (whole >= 3600) parts.unshift(Math.floor(whole / 3600));
  return parts.map(part => String(part).padStart(2, '0')).join(':');
}
