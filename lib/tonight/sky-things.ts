/** The files behind the picture of tonight's sky: stars, constellations and distances. Each is downloaded once. */

import type { StarDistance } from './cards';
import type { NamedStar } from './evening';

export interface SkyFigures {
  /** Name, how well known it is (1 = best), where the name goes [RA, Dec], and lines of RA and Dec in turn. */
  figures: [name: string, rank: number, at: [number, number], lines: number[][]][];
  stars: NamedStar[];
}

export interface SkyThings extends SkyFigures {
  /** Five numbers each: x, y, z on J2000 axes, magnitude, B-V. The brightest first. */
  catalogue: Float32Array;
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

/** Downloads once. After a failure the next call tries again. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null;
  return () => {
    loading ??= load();
    loading.catch(() => { loading = null; });
    return loading;
  };
}

export const loadStarDistances = once(async () => (await get('/data/star-distances.json')).json() as Promise<StarDistance[]>);

/** Rejects if the stars cannot be had. */
export const loadSkyThings = once(async (): Promise<SkyThings> => {
  const [catalogue, figures] = await Promise.all([
    get('/data/stars.bin').then(response => response.arrayBuffer()),
    get('/data/sky-figures.json').then(response => response.json() as Promise<SkyFigures>),
  ]);
  return { ...figures, catalogue: new Float32Array(catalogue) };
});
