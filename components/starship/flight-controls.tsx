'use client';

/** The choice of cameras and chapters, and turning the view by hand. */

import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type WheelEvent } from 'react';
import { List, SwitchCamera } from 'lucide-react';
import type { CameraChoice } from '@/lib/starship/director';
import { CHAPTERS, chapterAt } from '@/lib/starship/film';
import type { FlightPlayer } from '@/lib/starship/player';
import type { Pilot } from './starship-scene';

export const CAMERAS: { id: CameraChoice; name: string; hint: string }[] = [
  { id: 'director', name: 'Director', hint: 'The best view of every moment' },
  { id: 'chase', name: 'Chase', hint: 'Fly along beside it' },
  { id: 'onboard', name: 'On board', hint: 'A camera on the hull' },
  { id: 'tower', name: 'Tower', hint: 'From the roof of the launch tower' },
];

interface MenuProps { label: string; icon: ReactNode; children: (close: () => void) => ReactNode }

/** A round button that opens a small list above it. */
export function Menu({ label, icon, children }: MenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onPress = (e: Event) => { if (!box.current?.contains(e.target as Node)) setIsOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // Escape closes the list, not the film
      setIsOpen(false);
    };
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [isOpen]);
  return (
    <div ref={box} className="flight-menu">
      <button className="ride-round" onClick={() => setIsOpen(!isOpen)} aria-label={label} aria-expanded={isOpen}>{icon}</button>
      {isOpen && <div className="flight-list" role="group" aria-label={label}>{children(() => setIsOpen(false))}</div>}
    </div>
  );
}

/** @param onVr left out where nothing can be turned around */
export function CameraMenu({ camera, onChoose, onVr }: { camera: CameraChoice; onChoose: (camera: CameraChoice) => void; onVr?: () => void }) {
  return (
    <Menu label="Choose a camera" icon={<SwitchCamera />}>
      {close => (
        <>
          {CAMERAS.map(({ id, name, hint }) => (
            <button key={id} aria-pressed={id === camera} onClick={() => { onChoose(id); close(); }}><b>{name}</b><span>{hint}</span></button>
          ))}
          {onVr && <button onClick={() => { onVr(); close(); }}><b>In VR</b><span>Turn around, and see it all around you</span></button>}
        </>
      )}
    </Menu>
  );
}

export function ChapterMenu({ player }: { player: FlightPlayer }) {
  return (
    <Menu label="Jump to a chapter" icon={<List />}>
      {close => CHAPTERS.map(({ id, name, from }) => (
        <button key={id} aria-pressed={chapterAt(player.time).id === id} onClick={() => { player.seek(from + 0.05); close(); }}><b>{name}</b></button>
      ))}
    </Menu>
  );
}

const TURN_PER_PIXEL = 0.0055;
const [NEAREST, FARTHEST] = [2.6, 0.45]; // zoom

/** One finger or the mouse turns the view, two fingers or the wheel bring it closer. */
export function useLookAround({ look }: Pick<Pilot, 'look'>) {
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const zoom = (by: number) => { look.zoom = Math.min(NEAREST, Math.max(FARTHEST, look.zoom * by)); };
  const apart = () => {
    const [a, b] = [...fingers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const end = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: PointerEvent) => {
      const last = fingers.current.get(e.pointerId);
      if (!last) return;
      if (fingers.current.size === 2) {
        const before = apart();
        Object.assign(last, { x: e.clientX, y: e.clientY });
        zoom(apart() / Math.max(1, before));
        return;
      }
      look.yaw -= (e.clientX - last.x) * TURN_PER_PIXEL;
      look.pitch += (e.clientY - last.y) * TURN_PER_PIXEL;
      Object.assign(last, { x: e.clientX, y: e.clientY });
    },
    onPointerUp: end,
    onPointerCancel: end,
    onWheel: (e: WheelEvent) => zoom(Math.exp(-e.deltaY * 0.0012)),
  };
}
