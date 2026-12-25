/**
 * sim-clock.ts
 *
 * The one clock for the 3D scene AND the UI panels: satellites, Earth's
 * rotation, Moon, Sun and stars all read time from here, so what is drawn and
 * what is displayed always agree.
 *
 * It runs at true speed by default. The time bar can pause, speed up or scrub
 * it; Artemis playback temporarily overrides it with the mission's own date.
 */

export const CLOCK_RATES = [1, 10, 100, 1000] as const;

/** Orbit elements (TLEs) lose accuracy quickly, so scrubbing stops here. */
export const MAX_OFFSET_MS = 7 * 86400000;

export interface ClockSnapshot {
  rate: number;
  paused: boolean;
  /** True while the clock is simply the real time, running at 1x. */
  live: boolean;
  /** True while a mission replay controls the date. */
  replaying: boolean;
}

let anchorSimMs = Date.now();
let anchorRealMs = anchorSimMs;
let rate = 1;
let paused = false;
let detached = false; // has the user moved away from real time?
let overrideDate: Date | null = null;

const listeners = new Set<() => void>();
let snapshot: ClockSnapshot = { rate, paused, live: true, replaying: false };

function publish(): void {
  snapshot = {
    rate,
    paused,
    live: !detached && !overrideDate,
    replaying: overrideDate !== null,
  };
  listeners.forEach(listener => listener());
}

function simMs(): number {
  if (!detached) return Date.now();
  return paused ? anchorSimMs : anchorSimMs + (Date.now() - anchorRealMs) * rate;
}

/** Restart the timeline from the current sim time, before changing its speed. */
function reanchor(ms = simMs()): void {
  const now = Date.now();
  anchorSimMs = Math.min(now + MAX_OFFSET_MS, Math.max(now - MAX_OFFSET_MS, ms));
  anchorRealMs = now;
}

export function subscribeClock(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getClockSnapshot(): ClockSnapshot {
  return snapshot;
}

export function setClockRate(next: number): void {
  if (!detached && !paused && next === 1) return;
  reanchor();
  rate = next;
  paused = false;
  detached = true;
  publish();
}

export function setClockPaused(next: boolean): void {
  reanchor();
  paused = next;
  detached = true;
  publish();
}

export function seekClock(date: Date): void {
  reanchor(date.getTime());
  detached = true;
  publish();
}

/** Back to the real time at 1x. */
export function resetClockToNow(): void {
  rate = 1;
  paused = false;
  detached = false;
  publish();
}

// ─── Mission replay ──────────────────────────────────────────

export function setSimTimeOverride(date: Date | null): void {
  const wasReplaying = overrideDate !== null;
  overrideDate = date;
  if (wasReplaying !== (date !== null)) publish();
}

// ─── Reading the time ────────────────────────────────────────

export function getSimDate(): Date {
  return overrideDate ?? new Date(simMs());
}

let frameDate = new Date(anchorSimMs);

/**
 * Freeze the time for the frame about to be drawn. At 1000x a single real
 * millisecond is 7 km of ISS travel, so objects that read the clock at
 * slightly different moments of one frame would visibly jitter apart.
 */
export function latchFrameDate(): Date {
  // Running into the scrub limit pauses there instead of extrapolating
  if (detached && !paused && Math.abs(simMs() - Date.now()) >= MAX_OFFSET_MS) {
    setClockPaused(true);
  }
  frameDate = getSimDate();
  return frameDate;
}

/** Scene components: use this inside useFrame instead of getSimDate(). */
export function getFrameDate(): Date {
  return frameDate;
}
