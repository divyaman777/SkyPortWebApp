'use client';

/** A small line drawing in the flight display, as sharp as the screen and redrawn with the numbers. */

import { useEffect, useRef, type RefObject } from 'react';
import type { Shot } from '@/lib/starship/director';
import type { Stage } from '@/lib/starship/flight';
import { useReadings } from './use-data-display';

export const INK = { line: '#f2f6fa', text: '#b9c6d3', grid: 'rgba(220, 232, 245, 0.16)', edge: 'rgba(4, 8, 14, 0.9)' };
export const STAGE_INK: Record<Stage, string> = { booster: '#5fc9ff', ship: '#ffffff' };
export const STAGE_NAME: Record<Stage, string> = { booster: 'Booster', ship: 'Ship' };
/** What still lies ahead is only hinted at. */
export const AHEAD = 0.34;

/** Sizes in CSS pixels; `sharpness`: canvas pixels in each of them. */
export interface Paper { pen: CanvasRenderingContext2D; width: number; height: number; sharpness: number; font: string }
interface DrawingProps { shot: RefObject<Shot | null>; name: string; className: string; draw: (paper: Paper, shot: Shot) => void }

const MOST_PIXELS = 3; // per CSS pixel

export function Drawing({ shot, name, className, draw }: DrawingProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paper = useRef<Paper | null>(null);
  useEffect(() => {
    const element = canvas.current!;
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width === 0 || height === 0) return;
      const sharpness = Math.min(MOST_PIXELS, devicePixelRatio);
      Object.assign(element, { width: Math.round(width * sharpness), height: Math.round(height * sharpness) });
      const pen = element.getContext('2d')!;
      pen.scale(sharpness, sharpness);
      paper.current = { pen, width, height, sharpness, font: `11px ${getComputedStyle(element).fontFamily}` };
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useReadings(shot, now => {
    if (!paper.current) return;
    const { pen, width, height, font } = paper.current;
    pen.clearRect(0, 0, width, height);
    pen.save();
    Object.assign(pen, { font, lineWidth: 1, lineJoin: 'round', textBaseline: 'middle' });
    draw(paper.current, now);
    pen.restore();
  });
  return <canvas ref={canvas} className={className} role="img" aria-label={name} />;
}

export function drawDot(pen: CanvasRenderingContext2D, x: number, y: number, ink: string): void {
  pen.beginPath();
  pen.arc(x, y, 3.2, 0, 2 * Math.PI);
  Object.assign(pen, { fillStyle: ink, strokeStyle: INK.edge, lineWidth: 1.5 });
  pen.fill();
  pen.stroke();
}
