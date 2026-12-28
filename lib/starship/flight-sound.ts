/**
 * flight-sound.ts
 *
 * The sound of the Starship film, made while it plays: noise for the roar, sharp
 * cracks for the engines in thick air, hiss for water and wind. The browser's
 * sound thread plays loops that were drawn beforehand; the picture only turns
 * the volumes, so a slow picture never makes the sound stutter.
 */

import { announceSound, wantsSound } from '../sound-consent';
import { booms, crackle, hiss, roar, type Maker } from './noise';

const LOOP_SECONDS = 6;
const OVERLAP_SECONDS = 0.5; // the end of a loop fades into its beginning
const GLIDE = 0.09; // seconds in which a volume follows

/** Leaves quiet sound as it is and bends peaks, so that none is ever cut off by the loudspeaker. For what comes in at half its volume. */
function softPeaks(): Float32Array<ArrayBuffer> {
  const [bendsFrom, room] = [0.7, 0.26];
  return Float32Array.from({ length: 4097 }, (_, i) => {
    const level = 2 * (i / 2048 - 1);
    const above = Math.abs(level) - bendsFrom;
    return above <= 0 ? level : Math.sign(level) * (bendsFrom + room * Math.tanh(above / room));
  });
}

function drawn(context: AudioContext, make: Maker, seconds: number, isLoop: boolean): AudioBuffer {
  const { sampleRate } = context;
  const [length, overlap] = [Math.floor(seconds * sampleRate), isLoop ? Math.floor(OVERLAP_SECONDS * sampleRate) : 0];
  const buffer = context.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = new Float32Array(length + overlap);
    make(samples, sampleRate, Math.random);
    for (let k = 0; k < overlap; k++) {
      const share = k / overlap;
      samples[k] = samples[k] * Math.sqrt(share) + samples[length + k] * Math.sqrt(1 - share);
    }
    buffer.copyToChannel(samples.subarray(0, length), channel);
  }
  return buffer;
}

interface Voice { filter: BiquadFilterNode; volume: GainNode }

/** What can be heard at a moment, each 0 to 1. */
export interface Loudness {
  /** Engines, for somebody at the place of the camera. */
  engines: number;
  /** How much of the high tones arrives: far away only the deep ones are left. */
  nearness: number;
  /** Shock waves in thick air. */
  crackle: number;
  water: number;
  wind: number;
}
export const SILENCE: Loudness = { engines: 0, nearness: 0, crackle: 0, water: 0, wind: 0 };

export class FlightSound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: Record<'roar' | 'crackle' | 'water' | 'wind', Voice> | null = null;
  private bangs: AudioBuffer | null = null;

  /** To be called from a tap: browsers allow no sound before one. */
  allow(): void {
    if (!wantsSound() || typeof AudioContext === 'undefined') return;
    announceSound('playback');
    if (!this.context) this.build(new AudioContext());
    void this.context!.resume().catch(() => {}); // not allowed: the film goes on in silence
  }

  private build(context: AudioContext): void {
    this.context = context;
    // The loudest moments are squeezed, not cut off
    const squeeze = new DynamicsCompressorNode(context, { threshold: -16, ratio: 6, attack: 0.004, release: 0.25 });
    this.master = new GainNode(context, { gain: 0 });
    // The squeezer makes everything louder by itself
    const trim = new GainNode(context, { gain: 0.72 / 2 });
    this.master.connect(squeeze).connect(trim).connect(new WaveShaperNode(context, { curve: softPeaks() })).connect(context.destination);
    const voice = (make: Maker, type: BiquadFilterType, frequency: number, Q = 0.7): Voice => {
      const source = new AudioBufferSourceNode(context, { buffer: drawn(context, make, LOOP_SECONDS, true), loop: true });
      const filter = new BiquadFilterNode(context, { type, frequency, Q });
      const volume = new GainNode(context, { gain: 0 });
      source.connect(filter).connect(volume).connect(this.master!);
      source.start();
      return { filter, volume };
    };
    this.voices = { roar: voice(roar, 'lowpass', 400), crackle: voice(crackle, 'bandpass', 900, 0.4), water: voice(hiss, 'bandpass', 1700, 0.5), wind: voice(hiss, 'lowpass', 420) };
    this.bangs = drawn(context, booms, 1.2, false);
  }

  /** Many times a second. */
  follow(loudness: Loudness, isOn: boolean): void {
    if (!this.context || !this.voices || !this.master) return;
    const now = this.context.currentTime;
    const to = (parameter: AudioParam, value: number, glide = GLIDE) => parameter.setTargetAtTime(value, now, glide);
    to(this.master.gain, isOn ? 0.9 : 0, 0.06);
    if (!isOn) return;
    const { engines, nearness, crackle: cracks, water, wind } = loudness;
    to(this.voices.roar.volume.gain, engines * 1.5);
    to(this.voices.roar.filter.frequency, 90 + 1500 * nearness * nearness);
    to(this.voices.crackle.volume.gain, cracks * 2.4);
    to(this.voices.crackle.filter.frequency, 300 + 1500 * nearness);
    to(this.voices.water.volume.gain, water * 0.16);
    to(this.voices.wind.volume.gain, wind * 0.5);
  }

  boom(strength: number): void {
    if (!this.context || !this.bangs || !this.master || this.context.state !== 'running') return;
    const source = new AudioBufferSourceNode(this.context, { buffer: this.bangs });
    source.connect(new GainNode(this.context, { gain: strength })).connect(this.master);
    source.start();
  }

  /** Gives the loudspeaker back to whatever played before. */
  close(): void {
    const { context } = this;
    this.follow(SILENCE, false);
    this.context = null;
    setTimeout(() => {
      void context?.close();
      announceSound('auto');
    }, 300);
  }
}
