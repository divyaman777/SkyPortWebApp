#!/usr/bin/env node
/**
 * Composes the music of the ride "Take me to space", of the short film made from
 * it, and of the short films of tonight's sky and of the Starship flight. Everything is worked out here, note
 * by note, except for one thing: near Saturn one hears the planet's own radio
 * waves, recorded by the Cassini spacecraft and brought down to where ears can
 * hear them (University of Iowa, CC BY 3.0).
 *
 * The roar of the start fades with the air, because there is no sound without it.
 *
 * Output: public/audio/{ride,ride-short,tonight,starship-short}.m4a      Needs macOS (afconvert).
 * Usage:  npm run build-ride-music -- <dir-with-SKR-03-324.wav> [--only=starship-short]
 *         (from https://space.physics.uiowa.edu/space-audio/cassini/SKR1/)
 */

import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { resolve } from 'path';
import { ACT_SECONDS, SCENES, startOf } from '../lib/ride/film';
import { booms, crackle, hiss, roar as rumble } from '../lib/starship/noise';
import { CUTS as FLIGHT_CUTS } from '../lib/starship/souvenir';

const RATE = 48_000;
/** As long as the films of "My sky tonight" (components/tonight/post-maker.ts). */
const TONIGHT_SECONDS = 12;
const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'public/audio');
const [downloads] = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
if (!downloads) throw new Error('Usage: npm run build-ride-music -- <dir-with-SKR-03-324.wav>');
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice('--only='.length);
mkdirSync(OUT, { recursive: true });

// The same every time it is built
const FIRST_SEED = 20261227;
let seed = FIRST_SEED;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const NOTES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
const hertz = note => {
  const [, name, octave] = note.match(/^([A-G][#b]?)(\d)$/);
  return 440 * 2 ** ((NOTES[name] + 12 * (Number(octave) + 1) - 69) / 12);
};
const clamp = x => Math.min(1, Math.max(0, x));
const soft = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

class Track {
  constructor(seconds) {
    this.seconds = seconds;
    this.length = Math.round(seconds * RATE);
    this.dry = [new Float32Array(this.length), new Float32Array(this.length)];
    this.wet = [new Float32Array(this.length), new Float32Array(this.length)]; // goes through the reverb
  }

  /** @param sampleAt value at `t` seconds after `from` */
  add(from, seconds, pan, dry, wet, sampleAt) {
    const [left, right] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
    const start = Math.max(0, Math.round(from * RATE));
    const end = Math.min(this.length, Math.round((from + seconds) * RATE));
    for (let i = start; i < end; i++) {
      const value = sampleAt(i / RATE - from);
      this.dry[0][i] += value * left * dry;
      this.dry[1][i] += value * right * dry;
      this.wet[0][i] += value * left * wet;
      this.wet[1][i] += value * right * wet;
    }
  }
}

// ─── Instruments ─────────────────────────────────────────────

/** Slow strings: several players per note, each a little out of tune, swelling and dimming. */
function pad(track, notes, from, seconds, { level, attack = 2.6, release = 3.2, brightness = 1 }) {
  for (const note of notes) {
    const base = hertz(note);
    const quiet = Math.min(1, (260 / base) ** 0.35);
    for (const cents of [-6, 0, 7]) {
      const frequency = base * 2 ** (cents / 1200);
      const partials = Math.min(9, Math.floor(5200 / frequency));
      const phases = Array.from({ length: partials }, random);
      const [sway, swayPhase] = [0.07 + random() * 0.09, random()];
      const pan = (random() * 2 - 1) * 0.75;
      track.add(from, seconds + release, pan, 0.55, 0.6, t => {
        const loud = soft(t / attack) * soft((seconds + release - t) / release);
        if (loud === 0) return 0;
        const open = brightness * (0.75 + 0.25 * Math.sin(2 * Math.PI * (sway * t + swayPhase)));
        let sum = 0;
        for (let n = 1; n <= partials; n++) sum += Math.sin(2 * Math.PI * (frequency * n * t + phases[n - 1])) * n ** -1.35 * Math.exp((-(n - 1) * 0.42) / open);
        return sum * loud * level * quiet * 0.05;
      });
    }
  }
}

/** A low note that is felt more than heard. */
function bass(track, note, from, seconds, level) {
  const frequency = hertz(note);
  track.add(from, seconds + 2.5, 0, 1, 0.1, t => {
    const loud = soft(t / 1.6) * soft((seconds + 2.5 - t) / 2.5);
    return (Math.sin(2 * Math.PI * frequency * t) + 0.22 * Math.sin(4 * Math.PI * frequency * t) + 0.08 * Math.sin(6 * Math.PI * frequency * t)) * loud * level * 0.2;
  });
}

/** Struck glass, far away. */
function bell(track, note, at, level) {
  const frequency = hertz(note);
  const partials = [[1, 1, 3.4], [2.001, 0.32, 2.2], [3.01, 0.12, 1.1], [5.43, 0.05, 0.5]];
  track.add(at, 6, (random() * 2 - 1) * 0.8, 0.35, 1, t =>
    partials.reduce((sum, [ratio, share, fade]) => sum + Math.sin(2 * Math.PI * frequency * ratio * t) * share * Math.exp(-t / fade), 0) * Math.min(1, t / 0.006) * level * 0.07);
}

/** The engines: deep noise that grows with the thrust and dies away as the air gets thin. */
function roar(track, from, seconds, level) {
  for (const pan of [-0.7, 0.7]) {
    let [a, b, slow] = [0, 0, 0];
    track.add(from, seconds, pan, 1, 0.25, t => {
      const share = t / seconds;
      const loud = soft(share / 0.2) * (1 - soft((share - 0.3) / 0.62));
      const cut = 0.004 + 0.02 * loud; // duller as it fades
      a += (random() * 2 - 1 - a) * cut;
      b += (a - b) * cut;
      slow += (random() * 2 - 1 - slow) * 0.0002;
      return b * (1 + slow * 6) * loud * level * 5;
    });
  }
}

/** A soft wave of air, up to a new scene. */
function rise(track, peak, seconds, level) {
  let [low, band] = [0, 0];
  track.add(peak - seconds, seconds * 1.5, 0, 0.4, 0.9, t => {
    const loud = t < seconds ? soft(t / seconds) ** 2 : 1 - soft((t - seconds) / (seconds * 0.5));
    const cut = 0.02 + 0.1 * loud;
    low += (random() * 2 - 1 - low) * cut;
    band += (low - band) * cut * 0.5;
    return (low - band) * loud * level * 0.35;
  });
}

/** One of the sounds of the Starship film (lib/starship/noise.ts), its high tones taken off at `cut` hertz. @param loudAt 0 to 1 for a share of its length */
function noise(track, make, from, seconds, { level, cut, loudAt = () => 1, wet = 0.15 }) {
  const keep = 1 - Math.exp((-2 * Math.PI * cut) / RATE);
  for (const pan of [-0.8, 0.8]) {
    const samples = new Float32Array(Math.ceil(seconds * RATE) + 1);
    make(samples, RATE, random);
    let [a, b] = [0, 0];
    track.add(from, seconds, pan, 1, wet, t => {
      a += (samples[Math.round(t * RATE)] - a) * keep;
      b += (a - b) * keep;
      const ends = soft(t / 0.04) * soft((seconds - t) / 0.12);
      return b * level * loudAt(t / seconds) * ends;
    });
  }
}

/** A drum as deep as a heartbeat, on every cut of the film. */
function strike(track, at, level) {
  track.add(at, 1.6, 0, 1, 0.35, t => Math.sin(2 * Math.PI * (38 * t + 5 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 3.6) * Math.min(1, t / 0.004) * level * 0.5);
}

function readWav(file) {
  const bytes = readFileSync(file);
  let [offset, format, data] = [12, null, null];
  while (offset + 8 <= bytes.length) {
    const [id, size] = [bytes.toString('ascii', offset, offset + 4), bytes.readUInt32LE(offset + 4)];
    if (id === 'fmt ') format = { channels: bytes.readUInt16LE(offset + 10), rate: bytes.readUInt32LE(offset + 12), bits: bytes.readUInt16LE(offset + 22) };
    if (id === 'data') data = bytes.subarray(offset + 8, Math.min(bytes.length, offset + 8 + size));
    offset += 8 + size + (size % 2);
  }
  const step = (format.bits / 8) * format.channels;
  const samples = Float32Array.from({ length: Math.floor(data.length / step) }, (_, i) => (format.bits === 8 ? (data[i * step] - 128) / 128 : data.readInt16LE(i * step) / 32768));
  const loudest = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) * 4;
  return { samples: samples.map(x => x / loudest), rate: format.rate };
}

const saturnRadio = readWav(resolve(downloads, 'SKR-03-324.wav'));

function saturn(track, from, seconds, level) {
  const start = 8; // seconds into the recording
  let calm = 0;
  track.add(from, seconds, 0, 0.35, 0.8, t => {
    const place = (start + t) * saturnRadio.rate;
    const [i, u] = [Math.floor(place), place % 1];
    const value = (saturnRadio.samples[i] ?? 0) * (1 - u) + (saturnRadio.samples[i + 1] ?? 0) * u;
    calm += (value - calm) * 0.22; // takes the edge off the hiss
    return calm * soft(t / 2) * soft((seconds - t) / 2.4) * level;
  });
}

// ─── The piece ───────────────────────────────────────────────

/** Chords and what else happens in each part; places are shares of its length. */
const PARTS = {
  launch: (track, from, long) => {
    roar(track, from, long * 0.92, 0.85);
    bass(track, 'D1', from + 0.1, long * 0.6, 0.5);
    bass(track, 'D2', from + 0.1, long - 1, 0.55);
    pad(track, ['D3', 'A3'], from, long * 0.5, { level: 0.75, attack: long * 0.25, brightness: 0.8 });
    pad(track, ['D3', 'A3', 'E4'], from + long * 0.32, long * 0.36, { level: 0.8, attack: long * 0.2 });
    rise(track, from + long * 0.68, long * 0.26, 0.5);
    pad(track, ['G3', 'B3', 'D4', 'F#4', 'A4'], from + long * 0.66, long * 0.34 - 0.6, { level: 0.85, attack: 1.4 });
    bells(track, from + long * 0.68, long * 0.3, ['D5', 'F#5', 'A5', 'B5'], 0.5);
  },
  station: (track, from, long) => {
    bass(track, 'B1', from, long * 0.48, 0.7);
    pad(track, ['B2', 'F#3', 'A3', 'D4', 'E4'], from, long * 0.48, { level: 0.85 });
    bass(track, 'G1', from + long * 0.5, long * 0.48 - 1, 0.7);
    pad(track, ['G2', 'D3', 'F#3', 'B3', 'A4'], from + long * 0.5, long * 0.48 - 1, { level: 0.85 });
    bells(track, from + 0.5, long - 1.5, ['F#4', 'A4', 'B4', 'D5', 'E5', 'F#5'], 0.8);
  },
  moon: (track, from, long) => {
    bass(track, 'E1', from, long * 0.5, 0.6);
    pad(track, ['E2', 'B2', 'G3', 'D4'], from, long * 0.52, { level: 0.6, brightness: 0.6 });
    // The Earth comes up
    rise(track, from + long * 0.56, long * 0.24, 0.55);
    bass(track, 'C2', from + long * 0.54, long * 0.2, 0.7);
    pad(track, ['C3', 'G3', 'B3', 'E4', 'F#4'], from + long * 0.53, long * 0.2, { level: 0.95, attack: 1.5, release: 2 });
    bass(track, 'D2', from + long * 0.76, long * 0.24 - 0.8, 0.75);
    pad(track, ['D3', 'A3', 'D4', 'F#4', 'A4'], from + long * 0.74, long * 0.26 - 0.8, { level: 1.05, attack: 1.3, brightness: 1.2 });
    bells(track, from + long * 0.56, long * 0.42, ['F#5', 'A5', 'B5', 'D6'], 0.55);
  },
  saturn: (track, from, long) => {
    saturn(track, from + 0.4, long - 1, 0.13);
    bass(track, 'Bb1', from, long * 0.5, 0.75);
    pad(track, ['Bb2', 'F3', 'A3', 'D4', 'E4'], from, long * 0.52, { level: 0.85, brightness: 0.85 });
    bass(track, 'G1', from + long * 0.55, long * 0.42, 0.7);
    pad(track, ['G2', 'D3', 'B3', 'F#4'], from + long * 0.54, long * 0.44 - 0.6, { level: 0.85, attack: 2 });
    bells(track, from + long * 0.6, long * 0.36, ['D5', 'F#5', 'B5'], 0.65);
  },
  nebula: (track, from, long) => {
    rise(track, from + long * 0.3, long * 0.3, 0.6);
    bass(track, 'D1', from + 0.3, long - 1.4, 0.55);
    bass(track, 'D2', from + 0.3, long - 1.4, 0.6);
    pad(track, ['D3', 'A3', 'C#4', 'E4', 'F#4'], from, long - 1, { level: 1, attack: long * 0.3, brightness: 1.25 });
    pad(track, ['A4', 'D5', 'F#5'], from + long * 0.25, long * 0.7 - 1, { level: 0.55, attack: long * 0.25, brightness: 1.1 });
    bells(track, from + long * 0.2, long * 0.76, ['A5', 'B5', 'C#6', 'E6', 'F#5', 'D5'], 0.85, 1.7);
  },
  home: (track, from, long) => {
    bass(track, 'G1', from, long * 0.3, 0.7);
    pad(track, ['G2', 'D3', 'A3', 'B3'], from, long * 0.34, { level: 0.85, attack: 1.4, release: 2.2 });
    bass(track, 'D2', from + long * 0.36, long * 0.6, 0.8);
    pad(track, ['D3', 'F#3', 'A3', 'D4', 'F#4'], from + long * 0.34, long * 0.62, { level: 1, attack: 1.6 });
    for (const [k, note] of ['A4', 'D5', 'F#5', 'A5'].entries()) bell(track, note, from + long * (0.36 + k * 0.09), 0.85);
  },
  /** Something comes up over the horizon, passes overhead and is gone. */
  pass: (track, from, long) => {
    bass(track, 'G1', from, long * 0.42, 0.65);
    pad(track, ['G2', 'D3', 'A3', 'B3'], from, long * 0.42, { level: 0.85, attack: 1.2, release: 2 });
    rise(track, from + long * 0.46, long * 0.36, 0.45);
    bass(track, 'D2', from + long * 0.45, long * 0.5, 0.8);
    pad(track, ['D3', 'A3', 'D4', 'E4', 'F#4'], from + long * 0.43, long * 0.52, { level: 1, attack: 1.3 });
    for (const [k, note] of ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6'].entries()) bell(track, note, from + 0.5 + k * long * 0.105, 0.75);
  },
  /** The Starship film, cut by cut: loud where there is air, music where there is none. */
  liftoff: (track, from, long) => {
    noise(track, rumble, from, long, { level: 1.5, cut: 900, loudAt: share => 0.35 + 0.65 * soft(share / 0.45) });
    noise(track, crackle, from, long, { level: 1.5, cut: 5200, loudAt: share => soft((share - 0.12) / 0.5) });
    bass(track, 'D1', from, long + 1, 0.6);
    pad(track, ['D3', 'A3', 'D4'], from, long + 1.4, { level: 0.8, attack: long * 0.7 });
  },
  climb: (track, from, long) => {
    strike(track, from, 0.9);
    noise(track, rumble, from, long, { level: 1.7, cut: 1200 });
    noise(track, crackle, from, long, { level: 1.9, cut: 6500, loudAt: share => 1 - 0.45 * share });
  },
  staging: (track, from, long) => {
    strike(track, from, 1);
    noise(track, rumble, from, long, { level: 0.7, cut: 130, loudAt: share => 1 - 0.6 * share });
    bass(track, 'Bb1', from, long, 0.8);
    pad(track, ['Bb2', 'F3', 'A3', 'D4'], from, long, { level: 1, attack: 0.5, release: 1.4 });
    bell(track, 'F5', from + long * 0.35, 0.8);
    bell(track, 'A5', from + long * 0.65, 0.8);
  },
  catch: (track, from, long) => {
    strike(track, from, 1);
    noise(track, booms, from + 0.1, 1.2, { level: 0.7, cut: 700, wet: 0.5 });
    noise(track, rumble, from, long, { level: 1.1, cut: 700, loudAt: share => 1 - 0.75 * soft((share - 0.6) / 0.4) });
    noise(track, crackle, from, long, { level: 0.8, cut: 4200, loudAt: share => 1 - soft((share - 0.55) / 0.4) });
    pad(track, ['G2', 'D3', 'B3'], from, long, { level: 0.9, attack: 0.6, release: 1.2 });
  },
  satellites: (track, from, long) => {
    strike(track, from, 0.7);
    bass(track, 'E1', from, long, 0.7);
    pad(track, ['E3', 'B3', 'D4', 'G4'], from, long, { level: 1.05, attack: 0.4, release: 1.4 });
    for (const [k, note] of ['B5', 'D6', 'E5'].entries()) bell(track, note, from + 0.15 + k * long * 0.28, 0.75);
  },
  're-entry': (track, from, long) => {
    strike(track, from, 1);
    noise(track, hiss, from, long, { level: 0.75, cut: 420, loudAt: share => 0.3 + 0.7 * soft(share / 0.8), wet: 0.3 });
    bass(track, 'A1', from, long, 0.85);
    pad(track, ['A2', 'E3', 'G3', 'C#4'], from, long, { level: 1.05, attack: 0.5, release: 0.9, brightness: 1.2 });
  },
  touchdown: (track, from, long) => {
    strike(track, from, 1.1);
    noise(track, rumble, from, long * 0.78, { level: 1, cut: 650, loudAt: share => 1 - soft((share - 0.6) / 0.4) });
    noise(track, crackle, from, long * 0.74, { level: 0.65, cut: 4000, loudAt: share => 1 - soft((share - 0.4) / 0.6) });
    bass(track, 'D2', from, long * 0.55, 0.85);
    pad(track, ['D3', 'F#3', 'A3', 'D4', 'F#4'], from, long * 0.55, { level: 1.1, attack: 0.7, release: 1.8 });
    for (const [k, note] of ['A4', 'D5', 'F#5'].entries()) bell(track, note, from + long * (0.36 + k * 0.1), 0.9);
  },
};

/** Single notes at easy distances, never two the same in a row. */
function bells(track, from, seconds, notes, level, perSecond = 0.75) {
  let last = '';
  for (let t = random() * 0.6; t < seconds; t += (0.7 + random() * 0.8) / perSecond) {
    const choice = notes.filter(note => note !== last);
    last = choice[Math.floor(random() * choice.length)];
    bell(track, last, from + t, level * (0.55 + 0.45 * random()));
  }
}

// ─── Room and level ──────────────────────────────────────────

/** Schroeder's reverb as in Freeverb: combs side by side, then allpasses in a row. */
function reverb(input, spread) {
  const scale = RATE / 44_100;
  const out = new Float32Array(input.length);
  for (const delay of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
    const line = new Float32Array(Math.round((delay * 2.1 + spread) * scale));
    let [at, dull] = [0, 0];
    for (let i = 0; i < input.length; i++) {
      const value = line[at];
      dull = value * 0.62 + dull * 0.38;
      line[at] = input[i] + dull * 0.9;
      at = (at + 1) % line.length;
      out[i] += value * 0.075;
    }
  }
  for (const delay of [556, 441, 341, 225]) {
    const line = new Float32Array(Math.round((delay + spread) * scale));
    let at = 0;
    for (let i = 0; i < out.length; i++) {
      const value = line[at];
      line[at] = out[i] + value * 0.5;
      out[i] = value - out[i] * 0.5;
      at = (at + 1) % line.length;
    }
  }
  return out;
}

const PEAK = 0.84;
const LOUDNESS = 0.15; // root mean square of the loud half

function mix(track) {
  const channels = [0, 1].map(c => {
    const echo = reverb(track.wet[c], c * 23);
    return track.dry[c].map((x, i) => x + echo[i]);
  });
  // Nothing below what small speakers and ears can use
  for (const samples of channels) {
    let [low, before] = [0, 0];
    for (let i = 0; i < samples.length; i++) {
      low = 0.9965 * (low + samples[i] - before);
      before = samples[i];
      samples[i] = low;
    }
  }
  const windows = [];
  for (let i = 0; i + RATE / 2 <= track.length; i += RATE / 2) {
    let sum = 0;
    for (let k = i; k < i + RATE / 2; k++) sum += channels[0][k] ** 2 + channels[1][k] ** 2;
    windows.push(Math.sqrt(sum / RATE));
  }
  const loud = windows.sort((a, b) => b - a).slice(0, Math.ceil(windows.length / 2));
  const gain = LOUDNESS / (loud.reduce((sum, x) => sum + x, 0) / loud.length);
  for (const samples of channels) {
    for (let i = 0; i < samples.length; i++) {
      const edge = soft((i / RATE) / 0.05) * soft((track.seconds - i / RATE) / 2.2);
      samples[i] = Math.tanh((samples[i] * gain) / PEAK) * PEAK * edge;
    }
  }
  return channels;
}

function writeM4a(name, [left, right]) {
  const wav = Buffer.alloc(44 + left.length * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + left.length * 4, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) {
    wav.writeInt16LE(Math.round(left[i] * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(right[i] * 32767), 46 + i * 4);
  }
  const dir = mkdtempSync(resolve(tmpdir(), 'music-'));
  const file = resolve(dir, `${name}.wav`);
  writeFileSync(file, wav);
  execFileSync('afconvert', [file, '-o', resolve(OUT, `${name}.m4a`), '-f', 'm4af', '-d', 'aac', '-b', '128000', '-s', '2']);
  rmSync(dir, { recursive: true });
}

function compose(name, parts) {
  if (only && only !== name) return;
  const track = new Track(parts.reduce((sum, [, seconds]) => sum + seconds, 0));
  let from = 0;
  for (const [part, seconds] of parts) {
    PARTS[part](track, from, seconds);
    from += seconds;
  }
  const channels = mix(track);
  writeM4a(name, channels);
  const level = second => {
    const [a, b] = [second * RATE, Math.min(track.length, (second + 2) * RATE)].map(Math.floor);
    let sum = 0;
    for (let i = a; i < b; i++) sum += channels[0][i] ** 2;
    return (20 * Math.log10(Math.sqrt(sum / (b - a)) + 1e-9)).toFixed(0);
  };
  console.log(`${name}: ${track.seconds.toFixed(1)} s, dB every 4 s: ${Array.from({ length: Math.floor(track.seconds / 4) }, (_, k) => level(k * 4)).join(' ')}`);
}

const acts = Object.keys(ACT_SECONDS);
const actOfScene = ({ takes: [{ from }] }) => acts.findLast(act => from >= startOf(act));
compose('ride', Object.entries(ACT_SECONDS));
compose('ride-short', acts.map(act => [act, SCENES.filter(scene => actOfScene(scene) === act).reduce((sum, { seconds }) => sum + seconds, 0)]));
compose('tonight', [['pass', TONIGHT_SECONDS]]);
seed = FIRST_SEED + 1; // sounds the same when it is composed alone
compose('starship-short', FLIGHT_CUTS.map(({ moment, seconds }) => [moment === 'home' ? 'touchdown' : moment, seconds]));
