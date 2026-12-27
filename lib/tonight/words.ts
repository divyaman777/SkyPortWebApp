/** What is written on a picture of tonight's sky. Nothing is claimed that has not been worked out for this very evening. */

import * as Astronomy from 'astronomy-engine';
import { clockTime, dayWords, sharesClock, shortDay } from '../clock-words';
import { about, count, formatDistance, lightTime } from '../distance-words';
import { Dice } from '../dice';
import type { BirthStar, Crowd, Evening, Figure, MoonView, Pass, Sight, SkyBody, WhiteNight } from './evening';

export interface EveningWords {
  /** Above the giant word: "Tonight over Pune" */
  hook: string;
  /** As wide as the picture: "Saturn", "Pune", "1994" */
  word: string;
  /** At the foot: when, where to look, and one thing worth knowing. */
  lines: string[];
  /** What the visitor has added. */
  own: string;
  /** All of it in one sentence, for the message that goes with the picture. */
  message: string;
}

export interface WordOrder {
  /** Null when the visitor would rather not say where it is. */
  city: string | null;
  zone: string;
  now: Date;
  /** Chooses among the facts: the same number always picks the same ones. */
  seed: number;
  own?: string;
}

const DIRECTIONS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const directionWords = (azimuth: number): string => DIRECTIONS[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8];

const KM_PER_AU = Astronomy.KM_PER_AU;
const over = (city: string | null): string => `over ${city ?? 'my home'}`;
const lookAt = ({ azimuth, elevation }: Pick<SkyBody, 'azimuth' | 'elevation'>): string =>
  `Look ${directionWords(azimuth)}, ${elevation > 60 ? 'high up' : elevation > 30 ? 'halfway up' : 'low down'}`;

/** What each kind of evening has to say. The time is the same for all of them. */
interface Subject {
  /** Without a day, it is put in front: "Tonight over Pune". */
  hook: string | null;
  word: string;
  look: string;
  fact: string | null;
  /** "Saturn is over Pune" */
  sentence: string;
}

// ─── Passes ──────────────────────────────────────────────────

/** Clearly brighter than Sirius (-1.46): how bright a craft gets cannot be foretold to the last tenth. */
const OUTSHINES_STARS = -2;
const NEARLY_OVERHEAD = 65; // degrees

const CRAFT_FACTS: Record<number, string[]> = {
  25544: ['It is 109 metres from end to end', 'People have lived on it since November 2000', 'What you see is sunlight, not a lamp'],
  48274: ['A crew lives and works on board', 'What you see is sunlight, not a lamp'],
  20580: ['It has watched the stars since 1990', 'What you see is sunlight, not a lamp'],
};

const PASS_WORDS: Record<number, string> = { 25544: 'Space Station', 48274: 'Tiangong', 20580: 'Hubble' };
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

function writePass({ craft, track, first, highest, last, fades }: Pass, city: string | null, dice: Dice): Subject {
  const minutes = Math.max(1, Math.round((last.at.getTime() - first.at.getTime()) / 60_000));
  const inView = track.filter(({ at }) => at >= first.at && at <= last.at);
  const brightest = Math.min(...inView.map(point => point.magnitude ?? Infinity));
  return {
    hook: city ? `${capital(craft.the)} over` : 'Coming over my home',
    word: city ?? PASS_WORDS[craft.noradId],
    look: `Look ${directionWords(first.azimuth)}`,
    fact: dice.pick([
      `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} in view, up to ${Math.round(highest.elevation)}° high`,
      `${about(highest.distanceKm)} km away at its highest`,
      ...(brightest < OUTSHINES_STARS ? ['Brighter than every star'] : []),
      ...(highest.elevation > NEARLY_OVERHEAD ? ['Almost straight overhead'] : []),
      ...(fades ? ['It fades as it flies into the Earth’s shadow'] : []),
      ...CRAFT_FACTS[craft.noradId],
    ]),
    sentence: `${capital(craft.the)} comes ${over(city)}`,
  };
}

// ─── Planets, stars and constellations ───────────────────────

const CRESCENT = 0.4; // lit share

function planetFacts(name: string, at: Date): string[] {
  const { geo_dist: distance, phase_fraction: lit } = Astronomy.Illumination(name as Astronomy.Body, at);
  const own: Record<string, string[]> = {
    Jupiter: ['Binoculars show its four big moons', 'Eleven Earths would fit side by side across it'],
    Saturn: ['A small telescope shows its rings', 'Nine Earths would fit side by side across it'],
    Mars: ['About half as wide as the Earth'],
    Mercury: ['The smallest of the planets'],
    Venus: ['Almost as large as the Earth', ...(lit < CRESCENT ? ['A small telescope shows it as a crescent'] : [])],
  };
  return [
    `${formatDistance(distance * KM_PER_AU)} away tonight`,
    `Its light needs ${lightTime(distance * KM_PER_AU)} to get here`,
    'That bright light is a planet, not a star',
    ...(own[name] ?? []),
  ];
}

/** The calendar year in which the light of this moment set out. */
export const lightLeft = (lightYears: number, at: Date): number => Math.floor(at.getUTCFullYear() + at.getUTCMonth() / 12 - lightYears);

const writeSight = ({ at, body }: Sight, city: string | null, dice: Dice): Subject => ({
  hook: null, word: body.name, look: lookAt(body), fact: dice.pick(planetFacts(body.name, at)), sentence: `${body.name} is ${over(city)}`,
});

const writeFigure = ({ name, spot, star, highestAt }: Figure, { city, zone }: WordOrder, dice: Dice): Subject => ({
  hook: null, word: name, look: lookAt(spot), sentence: `${name} is ${over(city)}`,
  fact: dice.pick([...(star ? [`Its brightest star is ${star}`] : []), ...(highestAt ? [`Highest at ${clockTime(highestAt, zone)}`] : []), `${Math.round(spot.elevation)}° above the horizon`]),
});

const ALMOST = 3; // years

function writeBirthStar({ body, lightYears, birthYear, leftIn }: BirthStar): Subject {
  const age = leftIn - birthYear;
  const hook = age === 0 ? 'This starlight is as old as me' : age <= ALMOST ? 'This starlight is almost as old as me' : `This starlight set out when I was ${age}`;
  return { hook, word: String(leftIn), look: lookAt(body), fact: `The star ${body.name}, about ${count(lightYears)} light-years away`, sentence: hook };
}

// ─── The Moon and the crowd ──────────────────────────────────

const PRINCIPAL = 7; // degrees either side of a quarter or a full Moon: about half a day

export function moonPhaseWords(angle: number): string {
  const near = (target: number) => Math.abs(((angle - target + 540) % 360) - 180) < PRINCIPAL;
  if (near(0)) return 'New Moon';
  if (near(90)) return 'First quarter';
  if (near(180)) return 'Full Moon';
  if (near(270)) return 'Last quarter';
  return `${angle < 180 ? 'Waxing' : 'Waning'} ${angle < 90 || angle > 270 ? 'crescent' : 'gibbous'}`;
}

/** The giant word for it: what people call it, or simply the Moon. */
function moonWord(angle: number): string {
  const phase = moonPhaseWords(angle);
  if (phase === 'Full Moon') return phase;
  return phase.endsWith('quarter') ? 'Half Moon' : 'The Moon';
}

function writeMoon({ at, body }: MoonView, { city, zone }: WordOrder, dice: Dice): Subject {
  const { phase_fraction: lit, geo_dist: distance } = Astronomy.Illumination(Astronomy.Body.Moon, at);
  const angle = Astronomy.MoonPhase(at);
  const full = Astronomy.SearchMoonPhase(180, at, 40);
  return {
    hook: null, word: moonWord(angle), look: lookAt(body), sentence: `The Moon is ${over(city)}`,
    fact: dice.pick([
      `${moonPhaseWords(angle)}, ${Math.round(lit * 100)}% lit`,
      `${about(distance * KM_PER_AU)} km away`,
      'In an hour it moves on by its own width',
      `Its light needs ${lightTime(distance * KM_PER_AU)} to get here`,
      ...(full ? [`Next full Moon: ${shortDay(full.date, zone)}`] : []),
    ]),
  };
}

const writeCrowd = ({ members, starlinks }: Crowd, city: string | null, dice: Dice): Subject => ({
  hook: `Satellites ${over(city)}`, word: count(members.length), look: 'Every line is a real one', sentence: `${count(members.length)} satellites are ${over(city)}`,
  fact: dice.pick([`${count(starlinks)} of them are Starlinks`, `Three minutes of their real paths`]),
});

const NEVER_SETS = -0.8; // degrees: the upper edge of the Sun is still in sight

const writeWhiteNight = ({ sunElevation }: WhiteNight, city: string | null): Subject => ({
  hook: sunElevation > NEVER_SETS ? 'The Sun does not set over' : 'No dark night over', word: city ?? 'My home', look: 'The Sun at its lowest',
  fact: sunElevation > NEVER_SETS ? null : `Only ${Math.max(1, Math.round(-sunElevation))}° below the horizon`,
  sentence: sunElevation > NEVER_SETS ? `The Sun does not set ${over(city)}` : `There is no dark night ${over(city)}`,
});

// ─── All together ────────────────────────────────────────────

function writeSubject(evening: Evening, order: WordOrder): Subject {
  const { city } = order;
  const dice = new Dice(order.seed);
  switch (evening.kind) {
    case 'pass': return writePass(evening, city, dice);
    case 'sight': return writeSight(evening, city, dice);
    case 'figure': return writeFigure(evening, order, dice);
    case 'birth-star': return writeBirthStar(evening);
    case 'moon': return writeMoon(evening, order, dice);
    case 'crowd': return writeCrowd(evening, city, dice);
    case 'white-night': return writeWhiteNight(evening, city);
  }
}

export function writeEvening(evening: Evening, order: WordOrder): EveningWords {
  const { city, zone, now, own = '' } = order;
  // For a pass, the moment to be outside is when it can first be seen
  const at = evening.kind === 'pass' ? evening.first.at : evening.at;
  const day = dayWords(at, now, zone);
  const clock = `${clockTime(at, zone)}${sharesClock(zone, at) ? '' : city ? ` in ${city}` : ' local time'}`;
  const { hook, word, look, fact, sentence } = writeSubject(evening, order);
  return {
    hook: hook ?? `${day} ${over(city)}`,
    word,
    lines: [`${hook ? `${day} ` : ''}${clock} · ${look}`, ...(fact ? [fact] : [])],
    own: own.trim(),
    message: `${sentence}. ${day}, ${clock}. ${look}.`,
  };
}
