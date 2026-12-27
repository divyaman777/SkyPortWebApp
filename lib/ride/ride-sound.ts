/**
 * ride-sound.ts
 *
 * The music of the ride. It is never bent to fit the picture: once it plays, it
 * plays through, and the picture follows its clock (see RidePlayer). Ears notice
 * the smallest gap, eyes forgive a skipped frame.
 *
 * Browsers only let a page play sound after a tap, so the tap that starts the
 * ride also wakes the sound, long before the music is needed.
 */

import { loadMusic } from '../share/music';

const MUSIC = '/audio/ride.m4a';
const STORAGE_KEY = 'skyport_ride_sound';
const FADE_SECONDS = 0.25; // a hard start or stop would click
/** Only a jump to another part of the ride brings them so far apart, seconds. */
const FARTHEST_APART = 1;
const LONGEST_DELAY = 0.5; // of wireless headphones

interface Playing { source: AudioBufferSourceNode; volume: GainNode; startedAt: number; from: number }

let context: AudioContext | null = null;
let music: AudioBuffer | null = null;
let loading: Promise<void> | null = null;
let playing: Playing | null = null;
let isWaking = false;

export function wantsSound(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function rememberSound(isOn: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, isOn ? 'on' : 'off');
  } catch {
    // private browsing: only for this visit
  }
}

/** Unpacked as a whole beforehand, so that nothing the ride does can interrupt it. */
export function prepareMusic(): void {
  if (music || !wantsSound()) return;
  loading ??= loadMusic(MUSIC).then(loaded => {
    music = loaded;
    loading = null;
  });
}

function wake(): void {
  if (!context || context.state === 'running' || isWaking) return;
  isWaking = true;
  context.resume().catch(() => {}).finally(() => { isWaking = false; }); // not allowed without a tap: the ride goes on in silence
}

/** iPhones play the sound of web pages only when their ring switch is on, unless a page says that it plays music. */
function announce(type: 'playback' | 'auto'): void {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
  if (audioSession) audioSession.type = type;
}

/** To be called from a tap. */
export function allowSound(): void {
  if (!wantsSound() || typeof AudioContext === 'undefined') return;
  announce('playback');
  context ??= new AudioContext();
  wake();
  prepareMusic();
}

function start(time: number): void {
  const source = new AudioBufferSourceNode(context!, { buffer: music });
  const volume = new GainNode(context!, { gain: 0 });
  source.connect(volume).connect(context!.destination);
  const startedAt = context!.currentTime;
  volume.gain.setValueAtTime(0, startedAt);
  volume.gain.linearRampToValueAtTime(1, startedAt + FADE_SECONDS);
  source.start(startedAt, time);
  playing = { source, volume, startedAt, from: time };
}

function fadeOut(): void {
  if (!playing) return;
  const { source, volume } = playing;
  const now = context!.currentTime;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setValueAtTime(volume.gain.value, now);
  volume.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
  source.stop(now + FADE_SECONDS);
  playing = null;
}

/** The part of the ride whose music is heard at this moment. Null while there is none. */
export function heardTime(): number | null {
  if (!playing || context!.state !== 'running') return null;
  const delay = Math.min(LONGEST_DELAY, context!.outputLatency || 0);
  return playing.from + Math.max(0, context!.currentTime - playing.startedAt - delay);
}

/** Many times a second: starts and stops the music with the ride, and takes it along when somebody jumps. */
export function followRide(time: number, isMoving: boolean): void {
  if (!isMoving) return fadeOut();
  if (!context || !music) return;
  if (context.state !== 'running') return wake();
  const heard = heardTime();
  if (heard !== null && Math.abs(heard - time) < FARTHEST_APART) return;
  fadeOut();
  if (time < music.duration - FADE_SECONDS) start(time);
}

/** At the end of the visit: gives the loudspeaker back to whatever played before. */
export function stopSound(): void {
  fadeOut();
  setTimeout(() => {
    if (playing) return; // another ride has begun
    void context?.suspend();
    announce('auto');
  }, FADE_SECONDS * 1000);
}
