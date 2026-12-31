'use client';

/** What is written over the ride, and its controls. They read the clock of the ride themselves, many times a second. */

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Camera, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { formatDistance } from '@/lib/distance-words';
import { actName, captionAt, captionStrength, type Caption } from '@/lib/ride/captions';
import type { Director } from '@/lib/ride/director';
import { ACTS } from '@/lib/ride/film';
import { usePlayer, type RidePlayer } from '@/lib/ride/ride-player';

/** Calls back on every animation frame. */
export function useEachFrame(callback: () => void): void {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      latest.current();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}

export function Captions({ captions, player }: { captions: Caption[]; player: RidePlayer }) {
  const box = useRef<HTMLDivElement>(null);
  const [caption, setCaption] = useState<Caption | null>(null);
  useEachFrame(() => {
    const now = captionAt(captions, player.time);
    if (now !== caption) setCaption(now);
    if (box.current) box.current.style.opacity = now && now === caption ? String(captionStrength(now, player.time)) : '0';
  });
  return (
    <div ref={box} className="ride-caption" role="status">
      {caption && <><p className="ride-caption-title">{caption.title}</p><p className="ride-caption-text">{caption.text}</p></>}
    </div>
  );
}

const DISTANCE_EVERY_MS = 80;

export function DistanceFromHome({ director, player }: { director: Director; player: RidePlayer }) {
  const value = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  useEachFrame(() => {
    const now = performance.now();
    if (!value.current || now - last.current < DISTANCE_EVERY_MS) return;
    last.current = now;
    value.current.textContent = formatDistance(director.distanceFromHome(player.time));
  });
  return <div className="ride-distance"><span ref={value} /><small>from {director.plan.city.name}</small></div>;
}

/** What the bar at the bottom knows about a film. */
export interface FilmGuide {
  /** For people who cannot see the bar. */
  label: string;
  /** Film times at which a new part begins. */
  marks: readonly number[];
  nameAt: (time: number) => string;
}
const RIDE_GUIDE: FilmGuide = { label: 'Place in the ride', marks: ACTS.slice(1).map(({ from }) => from), nameAt: actName };

function Timeline({ player, guide }: { player: RidePlayer; guide: FilmGuide }) {
  const bar = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  useEachFrame(() => {
    if (done.current) done.current.style.transform = `scaleX(${player.time / player.length})`;
    bar.current?.setAttribute('aria-valuenow', String(Math.round(player.time)));
    bar.current?.setAttribute('aria-valuetext', guide.nameAt(player.time));
  });
  const seekTo = (e: PointerEvent) => {
    const { left, width } = bar.current!.getBoundingClientRect();
    player.seek(((e.clientX - left) / width) * player.length);
  };
  return (
    <div
      ref={bar}
      className="ride-timeline"
      role="slider"
      tabIndex={0}
      aria-label={guide.label}
      aria-valuemin={0}
      aria-valuemax={Math.round(player.length)}
      onPointerDown={e => { isDragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); seekTo(e); }}
      onPointerMove={e => { if (isDragging.current) seekTo(e); }}
      onPointerUp={() => { isDragging.current = false; }}
      onPointerCancel={() => { isDragging.current = false; }}
    >
      <div className="ride-timeline-track"><div ref={done} /></div>
      {guide.marks.map(from => <i key={from} style={{ left: `${(from / player.length) * 100}%` }} />)}
    </div>
  );
}

const QUIET_AFTER_MS = 2600;

/** True while someone moves, touches or types, and always while the ride stands still. */
export function useIsAwake(isPlaying: boolean): boolean {
  const [isAwake, setIsAwake] = useState(true);
  useEffect(() => {
    let timer = 0;
    const wake = () => {
      setIsAwake(true);
      clearTimeout(timer);
      if (isPlaying) timer = window.setTimeout(() => setIsAwake(false), QUIET_AFTER_MS);
    };
    wake();
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach(event => window.addEventListener(event, wake));
    return () => {
      clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, wake));
    };
  }, [isPlaying]);
  return isAwake;
}

interface ControlsProps {
  player: RidePlayer;
  hasSound: boolean;
  onSoundToggle: () => void;
  /** Left out where no picture can be made. */
  onPhoto?: () => void;
  onClose: () => void;
  guide?: FilmGuide;
  /** More buttons, between the sound and the camera. */
  children?: ReactNode;
}

export function Controls({ player, hasSound, onSoundToggle, onPhoto, onClose, guide = RIDE_GUIDE, children }: ControlsProps) {
  const { isPlaying, isWaiting } = usePlayer(player);
  const isAwake = useIsAwake(isPlaying);
  return (
    <>
      <button className="ride-round ride-close" onClick={onClose} aria-label="Back to the globe"><X /></button>
      {isWaiting && <p className="ride-waiting" role="status">Loading the view ahead…</p>}
      <div className={`ride-controls ${isAwake ? '' : 'is-quiet'}`}>
        <button className="ride-round" onClick={() => (isPlaying ? player.pause() : player.play())} aria-label={isPlaying ? 'Pause' : 'Go on'}>
          {isPlaying ? <Pause /> : <Play />}
        </button>
        <Timeline player={player} guide={guide} />
        <button className="ride-round" onClick={onSoundToggle} aria-label={hasSound ? 'Sound off' : 'Sound on'} aria-pressed={hasSound}>
          {hasSound ? <Volume2 /> : <VolumeX />}
        </button>
        {children}
        {onPhoto && <button className="ride-round" onClick={onPhoto} aria-label="Make a picture of this view"><Camera /></button>}
      </div>
    </>
  );
}
