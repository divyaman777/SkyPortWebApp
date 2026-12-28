/**
 * ride-player.ts
 *
 * The clock of a film that is drawn as it plays: the ride, or a rocket's flight. While there is music, it follows what is heard. It
 * waits by itself where the ride has not been downloaded that far yet, but
 * never for longer than a short while.
 */

import { useSyncExternalStore } from 'react';
import { FILM_SECONDS } from './film';

export interface PlayerState {
  isPlaying: boolean;
  isWaiting: boolean;
  isOver: boolean;
}

const LONGEST_STEP = 0.1; // seconds: after a hiccup a silent ride goes on where it was
const PATIENCE = 8;
/** Once it has to wait, it waits for this much: one pause is better than ten short ones. */
const RESUME_AHEAD = 1.2;
/** How much faster or slower it may run to come together with the music. Nobody sees that. */
const HASTE = 0.1;
const LOST = 1; // seconds between picture and music after which it is not worth hurrying

export class RidePlayer {
  /** @param length of the film, seconds */
  constructor(readonly length: number = FILM_SECONDS) {}

  time = 0;
  /** The ride is ready up to here. */
  readyUntil = 0;
  /** For people who prefer no movement: which moment to show in place of the one that is due. */
  viewAt: ((time: number) => number) | null = null;
  /** After a jump, until the place where it landed is there. */
  isLanding = false;
  private waited = 0;
  private state: PlayerState = { isPlaying: false, isWaiting: false, isOver: false };
  private readonly listeners = new Set<() => void>();

  private update(patch: Partial<PlayerState>): void {
    const next = { ...this.state, ...patch };
    if ((Object.keys(next) as (keyof PlayerState)[]).every(key => next[key] === this.state[key])) return;
    this.state = next;
    this.listeners.forEach(listener => listener());
  }

  /** The moment that is on screen. */
  get shownTime(): number {
    return this.viewAt?.(this.time) ?? this.time;
  }

  readonly getState = (): PlayerState => this.state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  play(): void {
    if (this.state.isOver) this.time = 0;
    this.update({ isPlaying: true, isOver: false });
  }

  pause(): void {
    this.isLanding = false;
    this.update({ isPlaying: false, isWaiting: false });
  }

  seek(time: number): void {
    this.time = Math.min(this.length, Math.max(0, time));
    this.waited = 0;
    this.isLanding = this.state.isPlaying;
    this.readyUntil = Math.min(this.readyUntil, this.time); // what lies there may have been thrown away
    this.update({ isOver: false });
  }

  private stepFor(seconds: number, heard: number | null): number {
    const drift = heard === null ? LOST : heard - (this.time + seconds);
    if (Math.abs(drift) >= LOST) return Math.min(seconds, LONGEST_STEP);
    return seconds + Math.min(HASTE * seconds, Math.max(-HASTE * seconds, drift));
  }

  private isReadyFor(step: number): boolean {
    const until = this.time + (this.state.isWaiting ? RESUME_AHEAD : step);
    return Math.min(this.length, until) <= this.readyUntil;
  }

  /**
   * Once per drawn frame.
   * @param heard the film time of the music that is heard just now; null without music
   */
  advance(seconds: number, heard: number | null = null): void {
    if (!this.state.isPlaying) return;
    const step = this.stepFor(seconds, heard);
    if (this.isReadyFor(step)) {
      this.waited = 0;
    } else if (this.waited < PATIENCE) {
      this.waited += Math.min(seconds, LONGEST_STEP);
      this.update({ isWaiting: true });
      return;
    }
    this.time = Math.min(this.length, this.time + step);
    this.isLanding = false;
    this.update({ isWaiting: false });
    if (this.time === this.length) this.update({ isPlaying: false, isOver: true });
  }
}

const RESTING: PlayerState = { isPlaying: false, isWaiting: false, isOver: false };
export const usePlayer = (player: RidePlayer): PlayerState => useSyncExternalStore(player.subscribe, player.getState, () => RESTING);
