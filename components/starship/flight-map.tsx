'use client';

/** Where on the Earth it is: the ground track, the pad, and the night. */

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { sunPosition } from '@/lib/frames';
import { getGMST } from '@/lib/satellite-engine';
import type { Shot } from '@/lib/starship/director';
import type { FlightEvent, Stage } from '@/lib/starship/flight';
import { legAt, type Leg } from '@/lib/starship/readout-words';
import type { Readouts } from '@/lib/starship/readouts';
import { AHEAD, Drawing, drawDot, INK, STAGE_INK, type Paper } from './drawing';

const RADIANS = Math.PI / 180;

/** Degrees: the sides, the middle from south to north, and the lines of the grid. */
interface View { west: number; east: number; middle: number; grid: number }
const VIEWS: Record<Leg, View> = {
  ascent: { west: -101, east: -82, middle: 24.6, grid: 5 },
  orbit: { west: -180, east: 180, middle: 0, grid: 30 },
  entry: { west: -172, east: -88, middle: 25, grid: 15 },
};

/** `every`: seconds between two points; `behind` and `ahead`: how much of it is shown. */
interface Path { stage: Stage; from: FlightEvent | number; to: FlightEvent; every: number; behind: number; ahead: number }
const ALL = Infinity;
const PATHS: Record<Leg, Path[]> = {
  ascent: [{ stage: 'booster', from: 0, to: 'boosterCatch', every: 3, behind: ALL, ahead: ALL }, { stage: 'ship', from: 'hotStaging', to: 'insertionStart', every: 5, behind: ALL, ahead: ALL }],
  orbit: [{ stage: 'ship', from: 0, to: 'shipCatch', every: 30, behind: 5400, ahead: 2700 }],
  entry: [{ stage: 'ship', from: 78_600, to: 'shipCatch', every: 10, behind: ALL, ahead: ALL }],
};

interface Track extends Path { time: number[]; lat: number[]; lon: number[] }

function trackOf(readouts: Readouts, path: Path): Track {
  const { times } = readouts.flight.data;
  const [start, end] = [typeof path.from === 'number' ? path.from : times[path.from], times[path.to]];
  const time = Array.from({ length: Math.ceil((end - start) / path.every) + 1 }, (_, k) => Math.min(end, start + k * path.every));
  const places = time.map(moment => readouts.placeOf(path.stage, moment));
  return { ...path, time, lat: places.map(({ lat }) => lat), lon: places.map(({ lon }) => lon) };
}

interface Projection { x: (lon: number) => number; y: (lat: number) => number }

/** Equal steps in degrees, with true proportions in the middle of the view. */
function projectionOf({ west, east, middle }: View, { width, height }: Paper): Projection {
  const scale = width / (east - west);
  const upwards = scale / Math.cos(middle * RADIANS);
  return { x: lon => (lon - west) * scale, y: lat => height / 2 - (lat - middle) * upwards };
}

type Rings = [lon: number, lat: number][][];
let loadingLand: Promise<Rings> | null = null;
const loadLand = (): Promise<Rings> => (loadingLand ??= import('@/lib/earth-borders.json').then(({ default: { rings } }) => rings as unknown as Rings));

/** Thousands of corners that never change: drawn once for each view. */
function drawLand(rings: Rings, { x, y }: Projection, { width, height, sharpness }: Paper): HTMLCanvasElement {
  const land = Object.assign(document.createElement('canvas'), { width: Math.round(width * sharpness), height: Math.round(height * sharpness) });
  const pen = land.getContext('2d')!;
  pen.scale(sharpness, sharpness);
  pen.fillStyle = 'rgba(196, 212, 228, 0.34)';
  pen.beginPath();
  for (const ring of rings) {
    ring.forEach(([lon, lat], k) => (k ? pen.lineTo(x(lon), y(lat)) : pen.moveTo(x(lon), y(lat))));
    pen.closePath();
  }
  pen.fill();
  return land;
}

const NIGHT_STEP = 4; // pixels

function drawNight({ pen, width, height }: Paper, { west, east }: View, { y }: Projection, date: Date): void {
  const [sunX, sunY, sunZ] = sunPosition(date);
  const sunLon = Math.atan2(sunY, sunX) - getGMST(date);
  const sunHeight = sunZ / Math.hypot(sunX, sunY);
  pen.beginPath();
  for (let x = 0; x <= width + NIGHT_STEP; x += NIGHT_STEP) {
    const lon = (west + ((east - west) * x) / width) * RADIANS;
    pen.lineTo(x, y(Math.atan(-Math.cos(lon - sunLon) / sunHeight) / RADIANS));
  }
  // It is always night at the pole that leans away from the Sun
  const dark = sunHeight > 0 ? height + 1 : -1;
  pen.lineTo(width + NIGHT_STEP, dark);
  pen.lineTo(0, dark);
  pen.fillStyle = 'rgba(0, 2, 8, 0.55)';
  pen.fill();
}

function drawGrid({ pen, width, height }: Paper, { west, east, grid }: View, { x, y }: Projection): void {
  pen.fillStyle = 'rgba(220, 232, 245, 0.1)';
  for (let lon = Math.ceil(west / grid) * grid; lon <= east; lon += grid) pen.fillRect(Math.round(x(lon)), 0, 1, height);
  for (let lat = -90 + grid; lat < 90; lat += grid) pen.fillRect(0, Math.round(y(lat)), width, 1);
}

function drawTrack({ pen }: Paper, { x, y }: Projection, { stage, time, lat, lon, behind, ahead }: Track, mission: number): void {
  const line = (from: number, to: number) => {
    pen.beginPath();
    let before: number | null = null;
    time.forEach((moment, k) => {
      if (moment < from || moment > to) return;
      const isAcrossDateLine = before !== null && Math.abs(lon[k] - before) > 180;
      if (before === null || isAcrossDateLine) pen.moveTo(x(lon[k]), y(lat[k]));
      else pen.lineTo(x(lon[k]), y(lat[k]));
      before = lon[k];
    });
    pen.stroke();
  };
  Object.assign(pen, { strokeStyle: STAGE_INK[stage], lineWidth: 1.4, globalAlpha: AHEAD });
  line(mission, mission + ahead);
  pen.globalAlpha = 1;
  line(mission - behind, mission);
}

/** A small cross with an open middle. */
function drawPad({ pen }: Paper, x: number, y: number): void {
  pen.fillStyle = INK.line;
  for (const [dx, dy, w, h] of [[-7, 0, 4, 1], [4, 0, 4, 1], [0, -7, 1, 4], [0, 4, 1, 4]]) pen.fillRect(Math.round(x) + dx, Math.round(y) + dy, w, h);
}

interface Chart { tracks: Track[]; land: HTMLCanvasElement | null; size: string }

function drawChart(paper: Paper, leg: Leg, { tracks, land }: Chart, { mission, date, isStacked }: Shot, readouts: Readouts): void {
  const { pen } = paper;
  const { times, pad } = readouts.flight.data;
  const [view, projection] = [VIEWS[leg], projectionOf(VIEWS[leg], paper)];
  if (land) pen.drawImage(land, 0, 0, paper.width, paper.height);
  drawGrid(paper, view, projection);
  drawNight(paper, view, projection, date);
  tracks.forEach(track => drawTrack(paper, projection, track, mission));
  drawPad(paper, projection.x(pad.lon), projection.y(pad.lat));
  if (leg !== 'orbit') {
    // Beside the track, which leaves to the east and comes back from the west
    pen.textAlign = leg === 'ascent' ? 'left' : 'right';
    pen.fillText('Starbase', projection.x(pad.lon) + 8, projection.y(pad.lat) + (leg === 'ascent' ? -14 : 16));
  }
  const isShown: Record<Stage, boolean> = { booster: mission < times.boosterCatch + 30, ship: !isStacked };
  for (const stage of ['booster', 'ship'] as const) {
    if (!isShown[stage]) continue;
    const { lat, lon } = readouts.placeOf(stage, mission);
    drawDot(pen, projection.x(lon), projection.y(lat), STAGE_INK[stage]);
  }
}

export function FlightMap({ shot, readouts }: { shot: RefObject<Shot | null>; readouts: Readouts }) {
  const rings = useRef<Rings | null>(null);
  const charts = useMemo(() => new Map<Leg, Chart>(), [readouts]);
  useEffect(() => {
    loadLand().then(land => {
      rings.current = land;
      charts.clear();
    }).catch(() => { loadingLand = null; }); // without land the track is still true
  }, [charts]);
  const chartFor = (leg: Leg, paper: Paper): Chart => {
    const size = `${paper.width} ${paper.height} ${paper.sharpness}`;
    const ready = charts.get(leg);
    if (ready?.size === size) return ready;
    const chart: Chart = {
      size,
      tracks: ready?.tracks ?? PATHS[leg].map(path => trackOf(readouts, path)),
      land: rings.current && drawLand(rings.current, projectionOf(VIEWS[leg], paper), paper),
    };
    charts.set(leg, chart);
    return chart;
  };
  return (
    <Drawing shot={shot} className="flight-map" name="Map of the ground track, with the present place and the night side of the Earth" draw={(paper, now) => {
      const leg = legAt(now.mission, readouts.flight.data.times);
      drawChart(paper, leg, chartFor(leg, paper), now, readouts);
    }} />
  );
}
