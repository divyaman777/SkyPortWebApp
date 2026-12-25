'use client';

/** Tiny world map for the status bar: day and night, you, and what you selected. */

import { useEffect, useRef } from 'react';
import { sunPosition } from '@/lib/frames';
import { getObserver } from '@/lib/observer-location';
import type { Satellite } from '@/lib/satellite-data';
import { getGMST } from '@/lib/satellite-engine';
import { getSimDate } from '@/lib/sim-clock';

const WIDTH = 68;
const HEIGHT = 34;
const SHARPNESS = 2; // canvas pixels per CSS pixel
const REDRAW_MS = 1000;
const NIGHT_COLUMNS = 34;

const toX = (lon: number) => ((lon + 180) / 360) * WIDTH;
const toY = (lat: number) => ((90 - lat) / 180) * HEIGHT;

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SHARPNESS;
  canvas.height = HEIGHT * SHARPNESS;
  const context = canvas.getContext('2d')!;
  context.scale(SHARPNESS, SHARPNESS);
  return [canvas, context];
}

/** Land outlines never change, so they are drawn once. */
async function drawLand(): Promise<HTMLCanvasElement> {
  const { default: borders } = await import('@/lib/earth-borders.json');
  const [canvas, context] = newCanvas();
  context.fillStyle = 'rgba(0, 255, 65, 0.35)';
  for (const ring of borders.rings as [number, number][][]) {
    context.beginPath();
    ring.forEach(([lon, lat], i) => (i ? context.lineTo(toX(lon), toY(lat)) : context.moveTo(toX(lon), toY(lat))));
    context.fill();
  }
  return canvas;
}

function shadeNight(context: CanvasRenderingContext2D, date: Date): void {
  const [x, y, z] = sunPosition(date);
  const sunLon = Math.atan2(y, x) - getGMST(date);
  const tanSunLat = z / Math.hypot(x, y);
  context.fillStyle = 'rgba(2, 4, 12, 0.6)';
  for (let i = 0; i < NIGHT_COLUMNS; i++) {
    const lon = (((i + 0.5) / NIGHT_COLUMNS) * 360 - 180) * (Math.PI / 180);
    const terminator = Math.atan(-Math.cos(lon - sunLon) / tanSunLat) * (180 / Math.PI);
    const [top, bottom] = tanSunLat > 0 ? [toY(terminator), HEIGHT] : [0, toY(terminator)];
    context.fillRect((i * WIDTH) / NIGHT_COLUMNS, top, WIDTH / NIGHT_COLUMNS, bottom - top);
  }
}

function drawDot(context: CanvasRenderingContext2D, lat: number, lon: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(toX(lon), toY(lat), 1.8, 0, 2 * Math.PI);
  context.fill();
}

export function MiniMap({ selected }: { selected: Satellite | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(selected);
  latest.current = selected;

  useEffect(() => {
    let land: HTMLCanvasElement | null = null;
    drawLand().then(result => { land = result; redraw(); });

    const redraw = () => {
      const context = canvas.current?.getContext('2d');
      if (!context) return;
      context.setTransform(SHARPNESS, 0, 0, SHARPNESS, 0, 0);
      context.fillStyle = '#0a1420';
      context.fillRect(0, 0, WIDTH, HEIGHT);
      if (land) context.drawImage(land, 0, 0, WIDTH, HEIGHT);
      shadeNight(context, getSimDate());
      const observer = getObserver();
      if (observer) drawDot(context, observer.lat, observer.lon, '#00D4FF');
      const satellite = latest.current;
      if (satellite) drawDot(context, satellite.latitude, satellite.longitude, '#FFB300');
    };
    redraw();
    const interval = setInterval(redraw, REDRAW_MS);
    return () => clearInterval(interval);
  }, []);

  return (
    <canvas
      ref={canvas}
      width={WIDTH * SHARPNESS}
      height={HEIGHT * SHARPNESS}
      style={{ width: WIDTH, height: HEIGHT }}
      role="img"
      aria-label="World map: day and night, your location in blue, the selected satellite in amber"
      title="Day and night now. Blue: you. Amber: the selected satellite."
      className="rounded border border-[rgba(0,255,65,0.2)] block"
    />
  );
}
