/** The whole sky as a round chart to hold over one's head: straight up in the middle, north at the top and so east on the left. */

import type { SkySpot } from '../tonight/evening';
import type { Landmark } from './shapes';

export const DOME_RADIUS = 170;
export type ChartPoint = [x: number, y: number];

export function onDome({ azimuth, elevation }: SkySpot, radius = DOME_RADIUS): ChartPoint {
  const [turn, out] = [(azimuth * Math.PI) / 180, (radius * (90 - elevation)) / 90];
  return [-Math.sin(turn) * out, -Math.cos(turn) * out].map(x => Math.round(x * 10) / 10) as ChartPoint;
}

export const lineOf = (points: ChartPoint[]): string => points.map(([x, y], k) => `${k ? 'L' : 'M'}${x} ${y}`).join('');

export interface Label { text: string; at: ChartPoint; anchor: 'start' | 'middle' | 'end' }

type Box = [left: number, top: number, right: number, bottom: number];
const LETTER = 6.1; // width of one at the size of the chart's names
const LINE = 13;

function boxOf({ text, at: [x, y], anchor }: Label): Box {
  const width = text.length * LETTER;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return [left, y - LINE + 3, left + width, y + 3];
}

const overlap = (a: Box, b: Box): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const GAP = 9;
const DOT = 4;

/** Where a name can stand next to its point: right, left, under or over it. */
const placesFor = (text: string, [x, y]: ChartPoint): Label[] => [
  { text, at: [x + GAP, y + 4], anchor: 'start' },
  { text, at: [x - GAP, y + 4], anchor: 'end' },
  { text, at: [x, y + GAP + 9], anchor: 'middle' },
  { text, at: [x, y - GAP], anchor: 'middle' },
];

const isInside = ([left, top, right, bottom]: Box): boolean =>
  [[left, top], [right, top], [left, bottom], [right, bottom]].every(([x, y]) => Math.hypot(x, y) < DOME_RADIUS - 2);

/** Names that neither cover the path nor each other. What finds no room stays without. */
export function placeLabels(must: [text: string, at: ChartPoint][], landmarks: Landmark[], path: ChartPoint[]): { times: Label[]; names: Label[] } {
  const taken: Box[] = [...path, ...landmarks.map(landmark => onDome(landmark))].map(([x, y]) => [x - DOT, y - DOT, x + DOT, y + DOT]);
  const put = (text: string, at: ChartPoint, isNeeded: boolean): Label[] => {
    const places = placesFor(text, at);
    const free = places.find(place => isInside(boxOf(place)) && !taken.some(box => overlap(box, boxOf(place)))) ?? (isNeeded ? places[0] : null);
    if (!free) return [];
    taken.push(boxOf(free));
    return [free];
  };
  const times = must.flatMap(([text, at]) => put(text, at, true));
  const names = [...landmarks].sort((a, b) => a.magnitude - b.magnitude).flatMap(landmark => put(landmark.name, onDome(landmark), false));
  return { times, names };
}
