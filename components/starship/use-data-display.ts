'use client';

/** Whether the visitor wants all the numbers, and a slow beat to write them with. */

import { useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Shot } from '@/lib/starship/director';
import { useEachFrame } from '../ride/ride-overlay';

const STORAGE_KEY = 'skyport_flight_data';
/** Phones; app/starship.css asks the same. */
const SMALL_SCREEN = '(max-width: 760px), (max-height: 480px)';
/** Room for the events under the two stages, above the captions. */
export const FITS_EVENTS = '(min-width: 761px) and (min-height: 700px)';
/** Room for the table, the curve and the map beside the rocket, and not in front of it. */
export const FITS_ALL = `${FITS_EVENTS} and (min-aspect-ratio: 1/1)`;

export const useScreen = (media: string): boolean => useSyncExternalStore(
  onChange => {
    const query = matchMedia(media);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  },
  () => matchMedia(media).matches,
  () => false,
);

/** Without a choice of the visitor it is open where there is room beside the rocket. */
function wantsData(): boolean {
  try {
    const choice = localStorage.getItem(STORAGE_KEY);
    if (choice) return choice === 'open';
  } catch {
    // private browsing: the default
  }
  return !matchMedia(SMALL_SCREEN).matches;
}

export function useDataDisplay(): { isOpen: boolean; toggle: () => void } {
  const [isOpen, setIsOpen] = useState(wantsData);
  const toggle = () => {
    setIsOpen(!isOpen);
    try {
      localStorage.setItem(STORAGE_KEY, isOpen ? 'closed' : 'open');
    } catch {
      // private browsing: only for this visit
    }
  };
  return { isOpen, toggle };
}

const EVERY_MS = 100;

/** Ten times a second, and for every part of the display in the same frame. */
export function useReadings(latest: RefObject<Shot | null>, show: (shot: Shot) => void): void {
  const last = useRef(-1);
  useEachFrame(() => {
    const beat = Math.floor(performance.now() / EVERY_MS);
    if (!latest.current || beat === last.current) return;
    last.current = beat;
    show(latest.current);
  });
}

/** Leaves the page alone when nothing has changed. */
export function write(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
