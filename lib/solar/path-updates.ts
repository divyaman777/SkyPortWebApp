/**
 * path-updates.ts
 *
 * Predicted paths of spacecraft run out after some weeks or months. A GitHub
 * Action records them again once a week (scripts/refresh-paths.mjs) and
 * publishes them outside the site, so nothing has to be deployed. They are laid
 * over the paths that come with the site, which stay the fallback.
 */

import { orbiterEnd, type OrbiterPath } from '@/lib/orbiter-path.mjs';
import type { TrackSegment } from '@/lib/track.mjs';

export interface Paths {
  tracks: Record<string, TrackSegment[]>;
  orbiters: Record<string, OrbiterPath>;
}
export interface PathUpdates extends Paths { generatedAt: string }

/** Set by the deploy workflow; unset in development. */
const UPDATES_URL = process.env.NEXT_PUBLIC_PATHS_URL;
const TIMEOUT_MS = 10000;

const isComplete = (file: Partial<PathUpdates> | null): file is PathUpdates =>
  Boolean(file?.generatedAt && file.tracks && file.orbiters);

/** Null when there are none; never rejects, because the site works without them. */
export async function fetchPathUpdates(url = UPDATES_URL): Promise<PathUpdates | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const file = await res.json();
    if (!isComplete(file)) throw new Error('the file is not complete');
    return file;
  } catch (err) {
    console.warn(`[SKYPORT] Refreshed spacecraft paths not available from ${url}:`, err);
    return null;
  }
}

const trackStart = (segments: TrackSegment[]) => Math.min(...segments.map(({ t }) => t[0]));
export const trackEnd = (segments: TrackSegment[]) => Math.max(...segments.map(({ t }) => t[t.length - 1]));

/** The part of a path before `day`, and the one point after it that the last curve runs to. */
function before(day: number, segments: TrackSegment[]): TrackSegment[] {
  return segments.filter(({ t }) => t[0] < day).map(({ center, t, r, v }) => {
    const next = t.findIndex(time => time >= day);
    const count = next === -1 ? t.length : next + 1;
    return { center, t: t.slice(0, count), r: r.slice(0, count * 3), v: v.slice(0, count * 3) };
  });
}

/** The first segment that covers a moment counts, so the new ones come first. Old predictions are dropped. */
const continued = (known: TrackSegment[], update: TrackSegment[]) => [...update, ...before(trackStart(update), known)];

/**
 * Takes the refreshed path of a spacecraft where it is newer than the one that
 * comes with the site, or reaches further.
 * @param madeAt  when the paths that come with the site were recorded
 */
export function applyUpdates(paths: Paths, updates: PathUpdates, madeAt: { tracks: string; orbiters: string }): Paths {
  const tracks = { ...paths.tracks };
  for (const [id, update] of Object.entries(updates.tracks)) {
    const known = paths.tracks[id];
    if (known && (updates.generatedAt > madeAt.tracks || trackEnd(update) > trackEnd(known))) tracks[id] = continued(known, update);
  }
  const orbiters = { ...paths.orbiters };
  for (const [id, update] of Object.entries(updates.orbiters)) {
    const known = paths.orbiters[id];
    if (known && (updates.generatedAt > madeAt.orbiters || orbiterEnd(update) > orbiterEnd(known))) orbiters[id] = update;
  }
  return { tracks, orbiters };
}
